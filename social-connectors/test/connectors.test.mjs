import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BlueskyConnector, DiscordConnector, TelegramConnector, PlatformHttp,
  createConnectors, platforms, validateText,
} from "@current-phase/social-connectors";

test("the public registry covers every platform and rejects invalid text before a network call", async () => {
  let requests = 0;
  const connectors = createConnectors(async () => {
    requests++;
    throw new Error("Unexpected request");
  });
  assert.deepEqual([...connectors.keys()], platforms);
  for (const connector of connectors.values()) {
    const destination = { name: "Example", remoteId: "1", credential: "fixture" };
    await assert.rejects(connector.publish(destination, "  "), { code: "EMPTY_POST", uncertain: false });
  }
  assert.equal(requests, 0);
});

test("Bluesky uses the verified PDS and stable DID for publication", async () => {
  const did = "did:plc:example";
  const endpoint = "https://example.host.bsky.network";
  const session = {
    did, handle: "example.bsky.social", accessJwt: "session",
    didDoc: { service: [{ id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: endpoint }] },
  };
  const http = new PlatformHttp(async (url, options) => {
    if (url === "https://bsky.social/xrpc/com.atproto.server.createSession") return Response.json(session);
    assert.equal(url, endpoint + "/xrpc/com.atproto.repo.createRecord");
    assert.equal(options.headers.get("authorization"), "Bearer session");
    const { repo, record } = JSON.parse(options.body);
    assert.equal(repo, did);
    assert.equal(record.text, "Hello");
    return Response.json({ uri: `at://${did}/app.bsky.feed.post/abc` });
  });
  const connector = new BlueskyConnector(http);
  const account = await connector.connect("@example.bsky.social", "password");
  const receipt = await connector.publish(account, "Hello");
  assert.equal(receipt.url, `https://bsky.app/profile/${did}/post/abc`);
  session.didDoc.service[0].id = did + "#atproto_pds";
  assert.equal((await connector.publish(account, "Hello")).id, receipt.id);
  session.didDoc.service[0].serviceEndpoint = "https://untrusted.invalid";
  await assert.rejects(connector.publish(account, "Hello"), { code: "UNSUPPORTED_PDS", uncertain: false });
});

test("Bluesky connects and publishes through regional hosts only under the trusted suffix", async () => {
  const did = "did:plc:example";
  const regional = "https://example.us-west.host.bsky.network";
  const service = { id: "#atproto_pds", type: "AtprotoPersonalDataServer", serviceEndpoint: regional };
  const writes = [];
  const connector = new BlueskyConnector(new PlatformHttp(async url => {
    if (url === "https://bsky.social/xrpc/com.atproto.server.createSession") {
      return Response.json({ did, handle: "example.bsky.social", accessJwt: "fixture", didDoc: { service: [service] } });
    }
    writes.push(url);
    return Response.json({ uri: `at://${did}/app.bsky.feed.post/abc` });
  }));
  const account = await connector.connect("example.bsky.social", "fixture");
  await connector.publish(account, "Hello");
  for (const invalid of [regional + ".invalid", regional + "@example.org", regional + "/path",
    regional + ":8080", regional.replace("https:", "http:"), "https://a.b.c.host.bsky.network"]) {
    service.serviceEndpoint = invalid;
    await assert.rejects(connector.connect("example.bsky.social", "fixture"), { code: "UNSUPPORTED_PDS" });
    await assert.rejects(connector.publish(account, "Hello"), { code: "UNSUPPORTED_PDS" });
  }
  assert.deepEqual(writes, [regional + "/xrpc/com.atproto.repo.createRecord"]);
});

test("Discord disables mentions and skips a moved webhook", async () => {
  const url = "https://discord.com/api/webhooks/123/fixture";
  const webhook = { type: 1, name: "News", guild_id: "1", channel_id: "2" };
  const http = new PlatformHttp(async (target, options) => {
    if (target === url) return Response.json(webhook);
    assert.equal(target, url + "?wait=true");
    assert.deepEqual(JSON.parse(options.body).allowed_mentions, { parse: [] });
    return Response.json({ id: "3", channel_id: "2" });
  });
  const connector = new DiscordConnector(http);
  const account = await connector.connect("", url);
  assert.equal((await connector.publish(account, "@everyone")).url, "https://discord.com/channels/1/2/3");
  webhook.channel_id = "4";
  await assert.rejects(connector.publish(account, "Hello"), { code: "CHANNEL_CHANGED" });
  await assert.rejects(connector.connect("", url.replace("discord.com", "example.com")), { code: "INVALID_WEBHOOK" });
});

test("Telegram resolves a channel once and distinguishes rejected writes from lost receipts", async () => {
  let response = new Response(null, { status: 403 });
  const http = new PlatformHttp(async (url, options) => {
    assert.equal(options.redirect, "error");
    if (url.endsWith("/getChat")) {
      return Response.json({ ok: true, result: { id: -1001, type: "channel", title: "News" } });
    }
    assert.equal(JSON.parse(options.body).chat_id, "-1001");
    return response;
  });
  const connector = new TelegramConnector(http);
  const account = await connector.connect("@news", "123:fixture");
  await assert.rejects(connector.publish(account, "Hello"), { code: "HTTP_403", uncertain: false });
  response = Response.json({ ok: true });
  await assert.rejects(connector.publish(account, "Hello"), { code: "INVALID_RESPONSE", uncertain: true });
});

test("Bluesky counts graphemes and bytes independently", () => {
  assert.equal(validateText("bluesky", "👋🏽".repeat(300)).length, 1200);
  assert.throws(() => validateText("bluesky", "a".repeat(301)), { code: "TEXT_LIMIT" });
  assert.throws(() => validateText("bluesky", "👩‍💻".repeat(300)), { code: "TEXT_LIMIT" });
  assert.throws(() => validateText("discord", "   "), { code: "EMPTY_POST" });
});
