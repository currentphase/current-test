import assert from "node:assert/strict";
import { createCipheriv, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { createConnectors } from "@current-phase/social-connectors";
import { AccountManager, SqliteAccounts, initializeAccounts, runAccountCommand } from "@current-phase/account-manager";

const owner = "alice";
const secret = "123:fixture-secret";

function fixture(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  initializeAccounts(db);
  const key = randomBytes(32);
  const store = new SqliteAccounts(db, key, () => false);
  const connectors = createConnectors(async (url, options) => {
    const { chat_id } = JSON.parse(options.body);
    assert.ok(url.endsWith("/getChat"));
    if (url.includes("expired")) return new Response(null, { status: 401 });
    const id = chat_id === "@other" ? -1002 : -1001;
    return Response.json({ ok: true, result: { id, title: chat_id, type: "channel" } });
  });
  const manager = new AccountManager(store, connectors);
  return { db, key, manager, store };
}

test("the account CLI reads credentials only for connection commands and never prints them", async t => {
  const { manager, store } = fixture(t);
  let reads = 0;
  const command = (...args) => runAccountCommand(manager, owner, args, async () => {
    reads++;
    return secret;
  });
  const output = await command("connect", "telegram", "@news");
  const account = JSON.parse(output);
  assert.deepEqual(Object.keys(account).sort(), ["id", "name", "platform"]);
  assert.equal(store.destination(owner, account.id).credential, secret);
  assert.deepEqual(JSON.parse(await command("list")), [account]);
  assert.doesNotMatch(output, /fixture-secret/);
  assert.equal(await command("disconnect", account.id), "Account disconnected");
  assert.deepEqual(JSON.parse(await command("list")), []);
  assert.equal(reads, 1);
  assert.throws(() => store.destination(owner, account.id), { code: "ACCOUNT_NOT_FOUND" });
});

test("reconnect only rotates credentials for the same provider destination", async t => {
  const { manager, store } = fixture(t);
  const account = await manager.connect(owner, "telegram", "@news", secret);
  const refresh = (target, token) => manager.reconnect(owner, account.id, target, token);
  await assert.rejects(refresh("@other", "123:new"), { code: "DESTINATION_CHANGED" });
  await assert.rejects(refresh("@news", "123:expired"), { code: "HTTP_401" });
  assert.equal(store.destination(owner, account.id).credential, secret);
  const updated = await refresh("@renamed", "123:new");
  assert.equal(updated.id, account.id);
  assert.equal(updated.name, "@renamed");
  assert.equal(store.destination(owner, account.id).credential, "123:new");
  assert.deepEqual(manager.list(owner), [updated]);
});

test("another owner cannot read, rotate or disconnect an account", async t => {
  const { manager, store } = fixture(t);
  const { id } = await manager.connect(owner, "telegram", "@news", secret);
  assert.deepEqual(manager.list("bob"), []);
  assert.throws(() => store.destination("bob", id), { code: "ACCOUNT_NOT_FOUND" });
  await assert.rejects(manager.reconnect("bob", id, "@news", "123:new"), { code: "ACCOUNT_NOT_FOUND" });
  assert.throws(() => manager.disconnect("bob", id), { code: "ACCOUNT_NOT_FOUND" });
  assert.equal(store.destination(owner, id).credential, secret);
});

test("a connection lost during verification cannot be reactivated by a late response", async t => {
  const { manager, store } = fixture(t);
  const { id } = await manager.connect(owner, "telegram", "@news", secret);
  const pending = manager.reconnect(owner, id, "@news", "123:new");
  manager.disconnect(owner, id);
  await assert.rejects(pending, { code: "ACCOUNT_NOT_FOUND" });
  assert.deepEqual(store.listAccounts(owner), []);
});

test("version 1 encrypted accounts remain readable without rewriting the original record", t => {
  const { db, key, store } = fixture(t);
  const id = "legacy";
  const platform = "telegram";
  const destination = { name: "@news", remoteId: "-1001", credential: secret };
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(JSON.stringify([owner, id, platform])));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(destination)), cipher.final()]);
  const stored = Buffer.concat([nonce, cipher.getAuthTag(), encrypted]);
  db.prepare("INSERT INTO accounts VALUES (?, ?, ?, ?, ?)").run(owner, id, platform, destination.name, stored);
  initializeAccounts(db);
  assert.deepEqual(store.destination(owner, id), destination);
  assert.deepEqual(store.account(owner, id), { id, platform, name: destination.name });
  const wrongKey = new SqliteAccounts(db, randomBytes(32), () => false);
  assert.throws(() => wrongKey.destination(owner, id), { code: "INVALID_CREDENTIALS" });
});
