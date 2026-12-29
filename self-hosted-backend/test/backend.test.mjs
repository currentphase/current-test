import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { openBackend, openDatabase } from "@current-phase/self-hosted-backend";

const exec = promisify(execFile);

function installation(t) {
  const directory = mkdtempSync(join(tmpdir(), "current-phase-backend-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test("independent processes initialize one installation and share its credential key", async t => {
  const directory = installation(t);
  const source = `
    import { openBackend } from "@current-phase/self-hosted-backend";
    const backend = openBackend();
    const owner = process.argv[1];
    try {
      console.log(backend.accounts.saveAccount(owner, "telegram", {
        name: "News", remoteId: "-100123", credential: "fixture-credential"
      }).id);
    } finally {
      backend.close();
    }
  `;
  const owners = ["one", "two", "three", "four"];
  const results = await Promise.allSettled(owners.map(async owner => {
    const { stdout } = await exec(process.execPath, ["--input-type=module", "-e", source, owner], {
      env: { ...process.env, CP_DATA_DIR: directory }, timeout: 10000,
    });
    return stdout.trim();
  }));
  const ids = results.map(result => {
    if (result.status === "rejected") throw result.reason;
    return result.value;
  });
  const backend = openBackend(directory);
  t.after(backend.close);
  for (const [index, owner] of owners.entries()) {
    assert.equal(backend.accounts.destination(owner, ids[index]).credential, "fixture-credential");
  }
  assert.equal(readFileSync(join(directory, "credentials.key")).length, 32);
  assert.ok(!readdirSync(directory).some(file => file.startsWith(".cp-key-")));
});

test("v2 SQLite data opens in place and preserves credentials and draft revisions", async t => {
  const directory = installation(t);
  const backend = openBackend(directory);
  const account = backend.accounts.saveAccount("owner", "telegram", {
    name: "News", remoteId: "-100123", credential: "fixture-credential",
  });
  const first = backend.posts.create("owner", {
    account_id: account.id, content: { platform: "telegram", text: "Hello" }, idempotency_key: "draft",
  });
  const edited = backend.posts.edit("owner", first.id, first.revision, { platform: "telegram", text: "Updated" });
  backend.close();
  const originalKey = readFileSync(join(directory, "credentials.key"));

  const { db } = openDatabase(directory);
  db.exec("DROP TABLE media_assets; PRAGMA user_version = 2");
  db.close();

  const reopened = openBackend(directory);
  t.after(reopened.close);
  assert.deepEqual(reopened.posts.get("owner", first.id), edited);
  assert.equal(reopened.accounts.destination("owner", account.id).credential, "fixture-credential");
  assert.deepEqual(reopened.media.list("owner", { limit: 1 }).assets, []);
  assert.deepEqual(readFileSync(join(directory, "credentials.key")), originalKey);
});

test("an existing database without a credentials key is never opened with a replacement", t => {
  const directory = installation(t);
  openBackend(directory).close();
  unlinkSync(join(directory, "credentials.key"));
  assert.throws(() => openBackend(directory), { code: "ENOENT" });
  assert.ok(!readdirSync(directory).includes("credentials.key"));
});

test("backend sends a queued publication without an MCP server", async t => {
  const directory = installation(t);
  const channel = { id: -1001, type: "channel", title: "News" };
  const requests = [];
  const backend = openBackend(directory, async (url, options) => {
    requests.push(new URL(url).pathname.split("/").at(-1));
    if (url.endsWith("/getChat")) return Response.json({ ok: true, result: channel });
    assert.deepEqual(JSON.parse(options.body), { chat_id: "-1001", text: "Hello" });
    return Response.json({ ok: true, result: { chat: channel, message_id: 17 } });
  });
  t.after(backend.close);
  const account = await backend.accountManager.connect("owner", "telegram", "@news", "123:fixture");
  const post = backend.posts.create("owner", {
    account_id: account.id, content: { platform: "telegram", text: "Hello" }, idempotency_key: "draft",
  });
  backend.posts.submit("owner", post.id, post.revision, null);
  assert.equal(await backend.worker.deliverNext(), true);
  assert.equal(backend.posts.get("owner", post.id).external_id, "17");
  assert.deepEqual(requests, ["getChat", "sendMessage"]);
});
