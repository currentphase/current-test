import type { DatabaseSync } from "node:sqlite";
import type { Platform, Receipt } from "@current-phase/social-connectors";
import type { Delivery, DeliveryQueue } from "./contracts.js";

export class SqliteQueue implements DeliveryQueue {
  constructor(private readonly db: DatabaseSync) {}

  hasPendingForAccount(owner: string, accountId: string): boolean {
    return this.db.prepare(`
      SELECT 1 FROM posts WHERE owner = ? AND account_id = ?
      AND status IN ('queued', 'scheduled', 'publishing') LIMIT 1
    `).get(owner, accountId) !== undefined;
  }

  claim(now: Date): Delivery | null {
    const row = this.db.prepare(`
      UPDATE posts SET status = 'publishing', claimed_at = ?, revision = revision + 1
      WHERE rowid = (
        SELECT rowid FROM posts WHERE status = 'queued' OR (status = 'scheduled' AND scheduled_at <= ?)
        ORDER BY coalesce(scheduled_at, created_at), id LIMIT 1
      )
      RETURNING owner, id, account_id, revision, text, title,
        (SELECT platform FROM accounts WHERE owner = posts.owner AND id = posts.account_id) AS platform
    `).get(now.toISOString(), now.toISOString());
    return row ? {
      owner: row.owner as string, id: row.id as string, account_id: row.account_id as string,
      revision: row.revision as number,
      content: {
        platform: row.platform as Platform, text: row.text as string,
        ...(typeof row.title === "string" ? { title: row.title } : {}),
      },
    } : null;
  }

  complete({ owner, id, revision }: Delivery, receipt: Receipt) {
    this.db.prepare(`
      UPDATE posts SET status = 'published', published_at = ?, external_id = ?, external_url = ?,
        revision = revision + 1
      WHERE owner = ? AND id = ? AND status = 'publishing' AND revision = ?
    `).run(new Date().toISOString(), receipt.id, receipt.url, owner, id, revision);
  }

  fail({ owner, id, revision }: Delivery, status: "failed" | "uncertain", code: string) {
    this.db.prepare(`
      UPDATE posts SET status = ?, error_code = ?, revision = revision + 1
      WHERE owner = ? AND id = ? AND status = 'publishing' AND revision = ?
    `).run(status, code, owner, id, revision);
  }

  recoverInterrupted(before: Date) {
    this.db.prepare(`
      UPDATE posts SET status = 'uncertain', error_code = 'WORKER_INTERRUPTED', revision = revision + 1
      WHERE status = 'publishing' AND claimed_at < ?
    `).run(before.toISOString());
  }
}
