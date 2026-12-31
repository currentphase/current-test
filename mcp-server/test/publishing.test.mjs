import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { openRuntime } from "../dist/runtime.js";
import { PublishingService } from "../dist/core/publishing.js";
import { openDatabase, SqlitePosts } from "@current-phase/self-hosted-backend";

const channel = { type: "channel", id: -100123, title: "News", username: "news" };
const destination = { name: "News", remoteId: String(channel.id), credential: "123:fixture-secret" };
const owner = "local";

function fixture(t, request) {
  const directory = mkdtempSync(join(tmpdir(), "community-"));
  const runtime = openRuntime(directory, request);
  const { db } = openDatabase(directory);
  const posts = new SqlitePosts(db);
  const permissions = new Set(["mcp:read", "mcp:write", "mcp:publish"]);
  const service = new PublishingService({ owner, permissions }, runtime.accounts, posts);
  const account = runtime.accounts.saveAccount(owner, "telegram", destination);
  const draft = { account_id: account.id, content: { platform: "telegram", text: "Hello" }, idempotency_key: "draft-1" };
  t.after(() => {
    db.close();
    runtime.close();
    rmSync(directory, { recursive: true, force: true });
  });
  return { runtime, directory, service, posts, permissions, draft };
}

test("a real stdio client can create, edit, schedule, cancel and delete a draft", async t => {
  const { directory, draft } = fixture(t);
  const client = new Client({ name: "test", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: ["dist/stdio.js"],
    env: { CP_DATA_DIR: directory },
    stderr: "pipe",
  });
  await client.connect(transport);
  t.after(() => client.close());
  const { tools } = await client.listTools();
  assert.equal(tools.length, 21);
  assert.match(client.getInstructions(), /open_current_phase_workspace/);
  for (const tool of tools) {
    for (const stage of ["invoking", "invoked"]) {
      const label = tool._meta["openai/toolInvocation/" + stage];
      assert.ok(label && label.length <= 64, tool.name);
    }
    if (tool.name.startsWith("open_") || ["search_publications", "validate_publications"].includes(tool.name)) {
      const uri = tool._meta.ui.resourceUri;
      assert.equal(tool._meta["openai/outputTemplate"], uri);
      assert.match((await client.readResource({ uri })).contents[0].text, /<html/);
    }
  }
  const uri = tools.find(tool => tool.name === "open_post_composer")._meta.ui.resourceUri;
  const [widget] = (await client.readResource({ uri })).contents;
  assert.equal(widget.mimeType, "text/html;profile=mcp-app");
  assert.match(widget.text, /Current Phase · Post composer/);
  const call = (name, args) => client.callTool({ name, arguments: args });
  const accounts = (await call("list_accounts", {})).structuredContent.accounts;
  for (const name of ["schedule_post", "update_post_composer", "update_publication_calendar", "get_publication_delivery"]) {
    const tool = tools.find(t => t.name === name);
    assert.deepEqual(tool._meta.ui.visibility, ["app"]);
    assert.equal(tool._meta["openai/outputTemplate"], undefined);
  }
  assert.ok(!tools.some(tool => tool.name === "start_current_phase"));
  for (const intent of ["launch", "connect", "accounts", "refresh"]) {
    const view = (await call("open_current_phase_workspace", {intent})).structuredContent;
    assert.equal(view.view, "accounts");
    assert.equal(view.intent, intent);
  }
  const workspace = (await call("open_current_phase_workspace", {})).structuredContent;
  assert.equal(workspace.view, "accounts");
  assert.deepEqual(workspace.accounts, accounts);
  assert.equal(workspace.platforms.length, 12);
  assert.equal(accounts[0].id, draft.account_id);
  assert.doesNotMatch(JSON.stringify(accounts), /fixture-secret/);
  const { post } = (await call("create_post", draft)).structuredContent;
  const saved = await call("open_content_library", { status: "draft" });
  assert.equal(saved.structuredContent.posts[0].id, post.id);
  const matches = await call("search_publications", { query: post.content.text.slice(0, 10) });
  assert.equal(matches.structuredContent.posts[0].id, post.id);
  const deliveryUri = tools.find(tool => tool.name === "open_publication_delivery")._meta.ui.resourceUri;
  assert.equal(tools.find(tool => tool.name === "publish_post")._meta.ui.resourceUri, deliveryUri);
  assert.equal((await call("open_post_composer", {})).structuredContent.compare_platforms, undefined);
  assert.equal((await call("open_post_composer", {compare_platforms:true})).structuredContent.compare_platforms, true);
  assert.match((await client.readResource({ uri: deliveryUri })).contents[0].text, /Delivery report/);
  const draftReceipt = (await call("open_publication_delivery", { post_id: post.id })).structuredContent;
  assert.equal(draftReceipt.post.id, post.id);
  assert.equal(draftReceipt.entries[0].status, "draft");
  assert.deepEqual((await call("open_publication_delivery", {})).structuredContent.entries, []);
  const check = (await call("validate_publications", { post_ids: [post.id] })).structuredContent.reports[0];
  assert.equal(check.ready, true);
  assert.equal(check.text.count, 5);
  const checkUri = tools.find(tool => ["search_publications", "validate_publications"].includes(tool.name))._meta.ui.resourceUri;
  assert.match((await client.readResource({ uri: checkUri })).contents[0].text, /Quality Check/);
  const invalid = (await call("validate_publications", {
    account_id: draft.account_id, content: { platform: "ghost", text: "" }, publish_at: "2000-01-01T00:00:00Z",
  })).structuredContent.reports[0];
  assert.deepEqual(invalid.issues.map(issue => issue.code), [
    "PLATFORM_MISMATCH", "EMPTY_POST", "TITLE_REQUIRED", "INVALID_SCHEDULE",
  ]);
  const libraryUri = tools.find(tool => tool.name === "open_post_library")._meta.ui.resourceUri;
  assert.match((await client.readResource({ uri: libraryUri })).contents[0].text, /Post library/);
  const library = (await call("open_post_library", { search: "HELLO", platform: "telegram" })).structuredContent;
  assert.equal(library.posts[0].id, post.id);
  assert.equal(library.platforms.length, 12);
  assert.doesNotMatch(JSON.stringify(library), /fixture-secret/);
  const opened = await call("open_post_composer", { post_id: post.id, content: { text: "Staged" } });
  assert.equal(opened.structuredContent.text, "Staged");
  assert.equal(opened.structuredContent.expected_revision, 1);
  assert.doesNotMatch(JSON.stringify(opened), /fixture-secret/);
  const composer_id = opened.structuredContent.composer_id;
  const schedule = {publish_at:"2099-01-01T21:00:00+04:00"};
  const update = await call("update_post_composer", {composer_id, account_id:draft.account_id,
    post_id:post.id, content:{...draft.content, text:"Edited in widget"}});
  assert.equal(update.structuredContent.updated, true);
  const quality = await call("validate_publications", {composer_id});
  assert.equal(quality.structuredContent.reports[0].excerpt, "Edited in widget");
  const proposed = await call("open_post_composer", {composer_id, schedule});
  assert.equal(proposed.structuredContent.text, "Edited in widget");
  assert.deepEqual(proposed.structuredContent.schedule, schedule);
  const selected = await call("open_publication_calendar", {post_id: post.id, ...schedule});
  assert.equal(selected.structuredContent.draft.text, "Hello");
  assert.equal(selected.structuredContent.publish_at, schedule.publish_at);
  assert.ok((await call("open_post_composer", {composer_id, schedule: {day:"2099-02-31"}})).isError);
  const original = await call("open_post_composer", { post_id: post.id, text_only: true });
  assert.equal(original.structuredContent.content.text, "Hello");
  const initial = { post_id: post.id, expected_revision: post.revision };
  const edited = await call("edit_draft", { ...initial, content: { ...draft.content, text: "Revised" } });
  assert.equal(edited.structuredContent.post.revision, 2);
  assert.ok((await call("publish_post", { ...initial, confirm_publish: true })).isError);
  const current = { ...initial, expected_revision: 2 };
  assert.ok((await call("publish_post", current)).isError);
  const scheduled = await call("schedule_post", {
    ...current, publish_at: "2099-01-01T10:00:00+03:00", confirm_publish: true,
  });
  assert.equal(scheduled.structuredContent.post.scheduled_at, "2099-01-01T07:00:00.000Z");
  const calendar = await call("open_publication_calendar", {
    from: "2099-01-01T00:00:00Z", until: "2099-01-02T00:00:00Z",
  });
  assert.equal(calendar.structuredContent.posts.length, 1);
  assert.equal(calendar.structuredContent.posts[0].status, "scheduled");
  assert.equal(calendar.structuredContent.next_after, null);
  const deliveries = (await call("open_publication_delivery", { status: "scheduled", limit: 1 })).structuredContent;
  assert.equal(deliveries.entries[0].scheduled_at, scheduled.structuredContent.post.scheduled_at);
  assert.equal(deliveries.entries[0].external_url, null);
  const calendarUri = tools.find(tool => tool.name === "open_publication_calendar")._meta.ui.resourceUri;
  assert.match((await client.readResource({ uri: calendarUri })).contents[0].text, /Publishing calendar/);
  assert.ok((await call("open_publication_calendar", { from: "2099-01-01T00:00:00Z" })).isError);
  const canceled = await call("cancel_scheduled_post", { ...initial, expected_revision: 3 });
  assert.equal(canceled.structuredContent.post.status, "draft");
  const deleted = await call("delete_draft", { ...initial, expected_revision: 4, confirm_delete: true });
  assert.equal(deleted.structuredContent.deleted, true);
  assert.ok((await call("create_post", draft)).isError);
  assert.deepEqual((await call("list_posts", {})).structuredContent.posts, []);
});

test("the media CLI and MCP share owner-scoped records without sending original files", async t => {
  const { directory, runtime } = fixture(t);
  const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAIAAAA8r+mnAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWNQcknDihioJwEA8yAZgTiUEgkAAAAASUVORK5CYII=", "base64");
  const path = join(directory, "fixture.png");
  writeFileSync(path, image);
  const env = { CP_DATA_DIR: directory };
  const cli = args => execFileSync(process.execPath, ["dist/media.js", ...args], { env, encoding: "utf8" });
  const item = JSON.parse(cli(["import", path]));
  const exported = join(directory, "export.png");
  cli(["export", item.id, exported]);
  assert.deepEqual(readFileSync(exported), image);
  const existing = spawnSync(process.execPath, ["dist/media.js", "export", item.id, exported], { env });
  assert.equal(existing.status, 1);
  assert.deepEqual(readFileSync(exported), image);
  await runtime.media.import("other", "private.png", image);

  const client = new Client({ name: "test", version: "1" });
  const transport = new StdioClientTransport({ command: process.execPath, args: ["dist/stdio.js"], env, stderr: "pipe" });
  await client.connect(transport);
  try {
    const response = await client.callTool({ name: "open_media_library", arguments: {} });
    assert.deepEqual(response.structuredContent.assets, [item]);
    assert.ok(response._meta.thumbnails[item.id]);
    assert.ok(!JSON.stringify(response).includes(image.toString("base64")));
    assert.ok(!JSON.stringify(response).includes("private.png"));
  } finally {
    await client.close();
  }
});

test("the library searches titles and text by owner and retains disconnected destinations", t => {
  const { runtime, service, posts, permissions, draft } = fixture(t);
  const blog = runtime.accounts.saveAccount(owner, "devto", { ...destination, name: "Blog" });
  const article = service.createDraft({
    account_id: blog.id, idempotency_key: "article",
    content: { platform: "devto", title: "Заметки о релизе", text: "Описание" },
  });
  const plain = service.createDraft({ ...draft, content: { ...draft.content, text: "Релиз готов 100%" } });
  runtime.accounts.removeAccount(owner, blog.id);
  const disconnected = service.openComposer({ post_id: article.id });
  assert.equal(disconnected.destination_available, false);
  assert.equal(disconnected.can_save, true);
  assert.equal(disconnected.can_publish, false);
  assert.equal(disconnected.title, "Заметки о релизе");
  assert.throws(() => service.publish(article.id, article.revision), { code: "ACCOUNT_NOT_FOUND" });
  const otherAccount = runtime.accounts.saveAccount("other", "telegram", destination);
  const other = new PublishingService({ owner: "other", permissions }, runtime.accounts, posts);
  other.createDraft({ ...draft, account_id: otherAccount.id, content: { ...draft.content, text: "Релиз другого автора" } });
  assert.equal(other.validatePublications({ post_ids: [article.id] }).reports[0].issues[0].code, "POST_NOT_FOUND");

  const filters = { search: "РЕЛИЗ", status: "draft", limit: 1 };
  const first = service.openLibrary(filters);
  assert.ok(first.accounts.some(account => account.id === blog.id));
  assert.ok(!first.accounts.some(account => account.id === otherAccount.id));
  const second = service.openLibrary({ ...filters, before: first.next_before });
  assert.deepEqual(new Set([...first.posts, ...second.posts].map(post => post.id)), new Set([article.id, plain.id]));
  assert.equal(second.next_before, null);
  assert.deepEqual(service.openLibrary({ ...filters, platform: "devto" }).posts.map(post => post.id), [article.id]);
  assert.deepEqual(service.openLibrary({ search: "%", limit: 25 }).posts.map(post => post.id), [plain.id]);
  permissions.delete("mcp:read");
  assert.throws(() => service.openLibrary(filters), { code: "INSUFFICIENT_SCOPE" });
  assert.throws(() => service.validatePublications({ post_ids: [article.id] }), { code: "INSUFFICIENT_SCOPE" });
});

test("calendar pagination preserves same-time entries and owner isolation", t => {
  const { runtime, service, posts, permissions, draft } = fixture(t);
  const when = "2099-01-02T10:00:00Z";
  const ids = ["first", "second", "third"].map(idempotency_key => {
    const post = service.createDraft({ ...draft, idempotency_key });
    return service.publish(post.id, post.revision, when).id;
  });
  const otherAccount = runtime.accounts.saveAccount("other", "telegram", destination);
  const other = new PublishingService({ owner: "other", permissions }, runtime.accounts, posts);
  const otherPost = other.createDraft({ ...draft, account_id: otherAccount.id });
  other.publish(otherPost.id, otherPost.revision, when);
  const range = { from: "2099-01-01T00:00:00Z", until: "2099-02-01T00:00:00Z", limit: 2 };
  const first = service.openCalendar(range);
  const next = service.openCalendar({ ...range, after: first.next_after });
  assert.deepEqual([...first.posts, ...next.posts].map(post => post.id), ids.sort());
  assert.equal(next.next_after, null);
  assert.deepEqual(service.openCalendar({ ...range, account_id: otherAccount.id }).posts, []);
});

test("two editors cannot overwrite the same saved revision", t => {
  const { runtime, service, posts, draft, permissions } = fixture(t);
  const post = service.createDraft(draft);
  const second = new PublishingService({ owner, permissions }, runtime.accounts, posts);
  const firstView = service.openComposer({ post_id: post.id });
  const secondView = second.openComposer({ post_id: post.id });
  service.editDraft(post.id, firstView.expected_revision, { ...draft.content, text: "First edit" });
  assert.throws(() => second.editDraft(post.id, secondView.expected_revision, {
    ...draft.content, text: "Second edit",
  }), { code: "POST_CONFLICT" });
  assert.equal(service.getPost(post.id).content.text, "First edit");
  permissions.delete("mcp:write");
  const readOnly = second.openComposer({ post_id: post.id });
  assert.equal(readOnly.can_save, false);
  assert.equal(readOnly.can_publish, false);
  assert.throws(() => second.editDraft(post.id, readOnly.expected_revision, draft.content), { code: "INSUFFICIENT_SCOPE" });
});

test("idempotency, scope and ownership checks precede any write", t => {
  const { runtime, service, posts, draft, permissions } = fixture(t);
  const post = service.createDraft(draft);
  assert.deepEqual(service.createDraft(draft), post);
  assert.throws(() => service.createDraft({ ...draft, content: { ...draft.content, text: "Different" } }), { code: "KEY_CONFLICT" });
  const other = new PublishingService({ owner: "other", permissions }, runtime.accounts, posts);
  assert.throws(() => other.openComposer({ post_id: post.id }), { code: "POST_NOT_FOUND" });
  assert.throws(() => other.getPost(post.id), { code: "POST_NOT_FOUND" });
  assert.throws(() => other.createDraft(draft), { code: "ACCOUNT_NOT_FOUND" });
  permissions.delete("mcp:publish");
  assert.throws(() => service.publish(post.id, 1), { code: "INSUFFICIENT_SCOPE" });
  assert.equal(service.getPost(post.id).status, "draft");
});

test("two workers sharing SQLite send one message and persist the external receipt", async t => {
  let sent = 0;
  const request = async (url, options) => {
    assert.ok(url.endsWith("/sendMessage"));
    assert.deepEqual(JSON.parse(options.body), { chat_id: "-100123", text: "Hello" });
    sent++;
    return Response.json({ ok: true, result: { chat: channel, message_id: 17 } });
  };
  const { runtime, directory, service, draft } = fixture(t, request);
  const second = openRuntime(directory, request);
  t.after(() => second.close());
  const post = service.createDraft(draft);
  service.publish(post.id, 1);
  assert.throws(() => runtime.accounts.removeAccount(owner, draft.account_id), { code: "DISCONNECT_FAILED" });
  await Promise.all([runtime.worker.deliverNext(), second.worker.deliverNext()]);
  assert.equal(sent, 1);
  assert.equal(service.getPost(post.id).external_url, "https://t.me/news/17");
  assert.equal(service.getPost(post.id).status, "published");
  const receipt = service.getPost(post.id);
  const delivery = service.openDelivery({ post_id: post.id, limit: 1 }).entries[0];
  assert.ok(delivery.claimed_at);
  assert.equal(delivery.external_url, "https://t.me/news/17");
  assert.equal(delivery.external_id, "17");
  const nextSecond = new Date(Date.parse(receipt.published_at) + 1000).toISOString();
  const calendar = service.openCalendar({ from: receipt.published_at, until: nextSecond, limit: 1 });
  assert.equal(calendar.posts[0].id, post.id);
  runtime.accounts.removeAccount(owner, draft.account_id);
  assert.deepEqual(service.listAccounts(), []);
  assert.equal(service.getPost(post.id).status, "published");
});

test("a timeout cannot trigger an automatic duplicate", async t => {
  const { runtime, service, draft } = fixture(t, async () => { throw new Error("fixture-secret"); });
  const post = service.createDraft(draft);
  service.publish(post.id, 1);
  await runtime.worker.deliverNext();
  assert.equal(service.getPost(post.id).status, "uncertain");
  assert.equal(service.getPost(post.id).error_code, "NETWORK_ERROR");
  const delivery = service.openDelivery({ status: "uncertain", limit: 1 }).entries[0];
  assert.equal(delivery.status, "uncertain");
  assert.equal(delivery.external_id, null);
  assert.equal(delivery.error_code, "NETWORK_ERROR");
  assert.equal(await runtime.worker.deliverNext(), false);
});

test("a scheduled post keeps its destination and uses the refreshed credential", async t => {
  const { runtime, service, draft } = fixture(t, async (url, options) => {
    assert.ok(url.includes("123:rotated"));
    if (url.endsWith("/getChat")) return Response.json({ ok: true, result: channel });
    assert.equal(JSON.parse(options.body).chat_id, String(channel.id));
    return Response.json({ ok: true, result: { chat: channel, message_id: 18 } });
  });
  const post = service.createDraft(draft);
  service.publish(post.id, post.revision, "2099-01-01T10:00:00Z");
  assert.throws(() => runtime.accountManager.disconnect(owner, draft.account_id), { code: "DISCONNECT_FAILED" });
  const account = await runtime.accountManager.reconnect(owner, draft.account_id, "@news", "123:rotated");
  assert.equal(account.id, draft.account_id);
  await runtime.worker.deliverNext(new Date("2099-01-01T11:00:00Z"));
  assert.equal(service.getPost(post.id).external_id, "18");
  runtime.accountManager.disconnect(owner, draft.account_id);
  assert.equal(service.getPost(post.id).status, "published");
});

test("a scheduled post waits until due and a crashed worker leaves an uncertain receipt", t => {
  const { runtime, service, draft } = fixture(t);
  const post = service.createDraft(draft);
  const when = "2099-01-01T00:00:00Z";
  service.publish(post.id, 1, when);
  assert.equal(runtime.queue.claim(new Date()), null);
  const claimed = runtime.queue.claim(new Date(when));
  runtime.queue.recoverInterrupted(new Date("2099-01-02T00:00:00Z"));
  runtime.queue.complete(claimed, { id: "late", url: null });
  assert.equal(service.getPost(post.id).status, "uncertain");
  assert.equal(runtime.queue.claim(new Date("2100-01-01")), null);
});

test("the v1 migration preserves old drafts and delivers article titles through the queue", async t => {
  const { runtime, directory, service, draft } = fixture(t, async (url, options) => {
    if (url.endsWith("/users/me")) return Response.json({ id: 8, username: "alice" });
    assert.match(url, /dev\.to\/api\/articles$/);
    assert.deepEqual(JSON.parse(options.body), {
      article: { title: "Revised title", body_markdown: "**Release notes**", published: true },
    });
    return Response.json({ id: 17, published: true, url: "https://dev.to/alice/release-notes" });
  });
  const old = service.createDraft(draft);
  const before = openDatabase(directory);
  before.db.exec("ALTER TABLE posts DROP COLUMN title; PRAGMA user_version = 1");
  before.db.close();
  const migrated = openDatabase(directory);
  migrated.db.close();
  assert.deepEqual(service.createDraft(draft), old);

  const account = await runtime.accountManager.connect(owner, "devto", "", "fixture-key");
  const article = service.createDraft({
    account_id: account.id, idempotency_key: "article",
    content: { platform: "devto", title: "Draft title", text: "**Release notes**" },
  });
  assert.equal(service.openComposer({ post_id: article.id }).title, "Draft title");
  const edited = service.editDraft(article.id, article.revision, { ...article.content, title: "Revised title" });
  service.publish(article.id, edited.revision);
  await runtime.worker.deliverNext();
  assert.equal(service.getPost(article.id).status, "published");
  assert.equal(service.getPost(article.id).content.title, "Revised title");
});

test("credentials are encrypted and scoped to the original account", t => {
  const { runtime, directory, draft } = fixture(t);
  const { db } = openDatabase(directory);
  t.after(() => db.close());
  const files = ["community.sqlite", "community.sqlite-wal"];
  for (const name of files) assert.ok(!readFileSync(join(directory, name)).includes("fixture-secret"));
  const account = runtime.accounts.saveAccount("other", "telegram", destination);
  db.prepare("UPDATE accounts SET credentials = (SELECT credentials FROM accounts WHERE id = ?) WHERE id = ?")
    .run(draft.account_id, account.id);
  assert.throws(() => runtime.accounts.destination("other", account.id));
});

test("an unsaved editor cannot cross users or survive a restart", async t => {
  const { runtime, permissions, draft } = fixture(t);
  const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
  async function connect(owner) {
    const client = new Client({name:"editor-test", version:"1"});
    const [a,b] = InMemoryTransport.createLinkedPair();
    await runtime.server({owner, permissions}).connect(a);
    await client.connect(b);
    t.after(() => client.close());
    return args => client.callTool({name:"open_post_composer", arguments:args});
  }
  const first = await connect("local");
  const staged = await first({ account_id:draft.account_id, content:draft.content });
  const composer_id = staged.structuredContent.composer_id;
  assert.equal(staged.structuredContent.post_id, null);
  const other = await connect("other");
  assert.ok((await other({composer_id, text_only:true})).isError);
  const next = await connect("local");
  assert.equal((await next({composer_id, schedule:{}})).structuredContent.text, "Hello");
  const { Editors } = await import("../dist/core/editors.js");
  assert.throws(() => new Editors().forOwner("local").read(composer_id), /expired/);
});
