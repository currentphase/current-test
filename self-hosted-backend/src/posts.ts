import { createHash, randomUUID } from "node:crypto";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type { Platform, PostContent } from "@current-phase/social-connectors";
import type { Account } from "@current-phase/account-manager";
import { PostStoreError, type Post, type PostFilter } from "./model.js";

type Row = Record<string, SQLOutputValue>;

function toPost(row: Row): Post {
  return {
    id: row.id as string,
    account_id: row.account_id as string,
    content: {
      platform: row.platform as Platform, text: row.text as string,
      ...(typeof row.title === "string" ? { title: row.title } : {}),
    },
    revision: row.revision as number,
    status: row.status as Post["status"],
    scheduled_at: row.scheduled_at as string | null,
    claimed_at: row.claimed_at as string | null,
    published_at: row.published_at as string | null,
    external_id: row.external_id as string | null,
    external_url: row.external_url as string | null,
    error_code: row.error_code as string | null,
  };
}

const selectPost = `
  SELECT p.*, a.platform FROM posts p
  JOIN accounts a ON a.owner = p.owner AND a.id = p.account_id
  WHERE p.owner = ? AND p.status <> 'deleted'
`;

export class SqlitePosts {
  constructor(private readonly db: DatabaseSync) {}

  libraryAccounts(owner: string): Account[] {
    return this.db.prepare(`
      SELECT a.id, a.name, a.platform FROM accounts a WHERE a.owner = ?
      AND (a.credentials IS NOT NULL OR EXISTS (
        SELECT 1 FROM posts p WHERE p.owner = a.owner AND p.account_id = a.id AND p.status <> 'deleted'
      ))
      ORDER BY a.name, a.id
    `).all(owner).map(row => ({ id: row.id as string, name: row.name as string, platform: row.platform as Platform }));
  }

  create(owner: string, draft: { account_id: string; content: PostContent; idempotency_key: string }): Post {
    const hash = createHash("sha256").update(JSON.stringify([draft.account_id, draft.content])).digest("hex");
    this.db.prepare(`
      INSERT INTO posts (owner, id, account_id, text, title, created_at, request_key, request_hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (owner, request_key) DO NOTHING
    `).run(owner, randomUUID(), draft.account_id, draft.content.text, draft.content.title ?? null,
      new Date().toISOString(), draft.idempotency_key, hash);
    const row = this.db.prepare(selectPost + " AND p.request_key = ?").get(owner, draft.idempotency_key);
    if (!row || row.request_hash !== hash) {
      throw new PostStoreError("KEY_CONFLICT", "Use a new idempotency key for a different draft");
    }
    return toPost(row);
  }

  get(owner: string, id: string): Post {
    const row = this.db.prepare(selectPost + " AND p.id = ?").get(owner, id);
    if (!row) throw new PostStoreError("POST_NOT_FOUND", "Post unavailable");
    return toPost(row);
  }

  list(owner: string, filter: PostFilter): Post[] {
    const calendar = filter.from !== undefined;
    const time = calendar ? "coalesce(scheduled_at, published_at)" : "created_at";
    const rowTime = calendar ? "coalesce(p.scheduled_at, p.published_at)" : "p.created_at";
    const direction = calendar ? "ASC" : "DESC";
    const comparison = calendar ? ">" : "<";
    const conditions: string[] = [];
    const values: string[] = [owner];
    if (filter.delivery_only) conditions.push("AND p.status <> 'draft'");
    if (filter.account_id) {
      conditions.push("AND p.account_id = ?");
      values.push(filter.account_id);
    }
    if (filter.status) {
      conditions.push("AND p.status = ?");
      values.push(filter.status);
    }
    if (filter.platform) {
      conditions.push("AND a.platform = ?");
      values.push(filter.platform);
    }
    if (filter.search) {
      conditions.push("AND (instr(fold_post_search(p.title), fold_post_search(?)) > 0 OR instr(fold_post_search(p.text), fold_post_search(?)) > 0)");
      values.push(filter.search, filter.search);
    }
    if (filter.from && filter.until) {
      conditions.push(`AND ${rowTime} >= ? AND ${rowTime} < ?`);
      values.push(filter.from, filter.until);
    }
    if (filter.before) {
      conditions.push(`AND (${rowTime}, p.id) ${comparison} (
        SELECT ${time}, id FROM posts WHERE owner = ? AND id = ?
      )`);
      values.push(owner, filter.before);
    }
    const rows = this.db.prepare(`
      ${selectPost} ${conditions.join(" ")}
      ORDER BY ${rowTime} ${direction}, p.id ${direction} LIMIT ?
    `).all(...values, filter.limit);
    return rows.map(toPost);
  }

  edit(owner: string, id: string, revision: number, content: Post["content"]) {
    return this.change(owner, id, revision, "text = ?, title = ?", [content.text, content.title ?? null]);
  }

  submit(owner: string, id: string, revision: number, when: string | null) {
    const activeDraft = `status = 'draft' AND EXISTS (
      SELECT 1 FROM accounts WHERE owner = posts.owner AND id = posts.account_id AND credentials IS NOT NULL
    )`;
    return this.change(owner, id, revision, "status = ?, scheduled_at = ?", [when ? "scheduled" : "queued", when], activeDraft);
  }

  cancel(owner: string, id: string, revision: number) {
    return this.change(owner, id, revision, "status = 'draft', scheduled_at = NULL", [], "status IN ('queued', 'scheduled')");
  }

  deleteDraft(owner: string, id: string, revision: number) {
    this.change(owner, id, revision, "status = 'deleted', text = '', title = NULL", []);
  }

  private change(owner: string, id: string, revision: number, fields: string, values: (string | null)[], condition = "status = 'draft'") {
    const row = this.db.prepare(`
      UPDATE posts SET ${fields}, revision = revision + 1
      WHERE owner = ? AND id = ? AND revision = ? AND ${condition}
      RETURNING *, (SELECT platform FROM accounts WHERE owner = posts.owner AND id = posts.account_id) AS platform
    `).get(...values, owner, id, revision);
    if (!row) throw new PostStoreError("POST_CONFLICT", "Check the latest revision and status before trying again");
    return toPost(row);
  }
}
