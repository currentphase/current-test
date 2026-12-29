import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { platforms } from "@current-phase/social-connectors";
import { fixtures, input, secret } from "../../social-connectors/test/provider-fixtures.mjs";
import { openRuntime } from "../dist/runtime.js";

const owner = "fixture-owner";
const did = "did:plc:fixture";
const pds = "https://fixture.host.bsky.network";
const blueskySession = "https://bsky.social/xrpc/com.atproto.server.createSession";
const blueskyPost = "at://" + did + "/app.bsky.feed.post/fixture";
const telegramApi = "https://api.telegram.org/bot123:fixture";
const channel = { id: -1001, type: "channel", title: "News", username: "news" };
const discordHook = "https://discord.com/api/webhooks/100/fixture";

const providers = {
  ...fixtures,
  bluesky: {
    target: "fixture.bsky.social",
    lookup: [[blueskySession, {
      accessJwt: "fixture", did, handle: "fixture.bsky.social",
      didDoc: { service: [{ type: "AtprotoPersonalDataServer", id: "#atproto_pds", serviceEndpoint: pds }] },
    }]],
    url: pds + "/xrpc/com.atproto.repo.createRecord", result: { uri: blueskyPost }, id: blueskyPost,
    check(body) { assert.equal(body.repo, did); assert.equal(body.record.text, input); },
  },
  telegram: {
    target: "@news", credential: "123:fixture",
    lookup: [[telegramApi + "/getChat", { ok: true, result: channel }]],
    url: telegramApi + "/sendMessage", id: "17",
    body: { chat_id: String(channel.id), text: input },
    result: { ok: true, result: { chat: channel, message_id: 17 } },
  },
  discord: {
    target: "", credential: discordHook,
    lookup: [[discordHook, { type: 1, name: "News", channel_id: "99", guild_id: "98" }]],
    url: discordHook + "?wait=true", id: "17",
    body: { content: input, allowed_mentions: { parse: [] } },
    result: { id: "17", channel_id: "99" },
  },
};

test("all 12 platforms pass from connected account through MCP draft, schedule, worker and delivery report", async t => {
  const directory = mkdtempSync(join(tmpdir(), "current-phase-platforms-"));
  const writes = new Map();
  const runtime = openRuntime(directory, async (url, options) => {
    const body = options.body ? JSON.parse(options.body) : undefined;
    const match = Object.values(providers).flatMap(fixture => fixture.lookup).find(([endpoint]) => endpoint === url);
    if (match && !body?.query?.startsWith("mutation")) return Response.json(match[1]);
    const entry = Object.entries(providers).find(([, fixture]) => fixture.url === url);
    assert.ok(entry, "Unexpected provider endpoint in fixture");
    const [platform, fixture] = entry;
    assert.equal(options.redirect, "error");
    if (fixture.check) fixture.check(body);
    else assert.deepEqual(body, fixture.body);
    writes.set(platform, (writes.get(platform) ?? 0) + 1);
    return typeof fixture.result === "string" ? new Response(fixture.result) : Response.json(fixture.result);
  });
  const server = runtime.server({ owner, permissions: new Set(["mcp:read", "mcp:write", "mcp:publish"]) });
  const client = new Client({ name: "platform audit", version: "1" });
  const [serverTransport, clientTransport] = InMemoryTransport.createLinkedPair();
  t.after(async () => {
    await client.close();
    await server.close();
    runtime.close();
    rmSync(directory, { recursive: true, force: true });
  });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, name + ": " + result.content[0]?.text);
    return result.structuredContent;
  };

  const when = "2099-01-02T10:00:00Z";
  const ids = new Map();
  assert.equal(platforms.length, 12);
  for (const platform of platforms) {
    const fixture = providers[platform];
    const account = await runtime.accountManager.connect(owner, platform, fixture.target, fixture.credential ?? secret);
    const content = { platform, text: input, ...(fixture.title ? { title: fixture.title } : {}) };
    const composer = await call("open_post_composer", { account_id: account.id, content });
    assert.equal(composer.text, input);
    assert.equal(composer.title, fixture.title ?? "");
    const { post } = await call("create_post", { account_id: account.id, content, idempotency_key: platform });
    ids.set(platform, post.id);
    const { reports } = await call("validate_publications", { post_ids: [post.id] });
    assert.equal(reports[0].ready, true, platform);
    await call("schedule_post", {
      post_id: post.id, expected_revision: post.revision, publish_at: when, confirm_publish: true,
    });
  }
  assert.equal(await runtime.worker.deliverNext(new Date("2099-01-02T09:59:59Z")), false);
  assert.equal(writes.size, 0);
  const calendar = await call("open_publication_calendar", { from: "2099-01-02T00:00:00Z", until: "2099-01-03T00:00:00Z" });
  assert.equal(calendar.posts.length, 12);
  assert.ok(calendar.posts.every(post => post.status === "scheduled"));
  for (const _platform of platforms) assert.equal(await runtime.worker.deliverNext(new Date(when)), true);
  assert.equal(await runtime.worker.deliverNext(new Date(when)), false);

  const first = await call("open_publication_delivery", { status: "published", limit: 6 });
  const second = await call("open_publication_delivery", { status: "published", limit: 6, before: first.next_before });
  const receipts = [...first.entries, ...second.entries];
  assert.equal(receipts.length, 12);
  assert.equal(second.next_before, null);
  for (const [platform, id] of ids) {
    assert.equal(writes.get(platform), 1, platform);
    const entry = receipts.find(receipt => receipt.id === id);
    assert.equal(entry.platform, platform);
    assert.equal(entry.external_id, providers[platform].id === undefined ? "101" : providers[platform].id, platform);
  }
  const library = await call("open_post_library", { search: "WORLD", status: "published" });
  assert.equal(library.posts.length, 12);
  assert.doesNotMatch(JSON.stringify(library), /fixture-secret/);
});
