import assert from "node:assert/strict";
import { test } from "node:test";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { openRuntime } from "../dist/runtime.js";

test("HTTP verifies issuer, recipient, expiry, user and permissions", { timeout: 10000 }, async t => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  const issuer = createServer((_req, res) => res.end(JSON.stringify({ keys: [{ ...key, kid: "test" }] })));
  issuer.listen(0, "127.0.0.1");
  await once(issuer, "listening");
  const base = `http://127.0.0.1:${issuer.address().port}`;
  const directory = mkdtempSync(join(tmpdir(), "community-http-"));
  const runtime = openRuntime(directory);
  runtime.accounts.saveAccount(JSON.stringify([base, "alice"]), "discord", {
    name: "Alice", remoteId: "123", credential: "fixture",
  });
  runtime.close();
  const resource = "http://127.0.0.1/mcp";
  const child = spawn(process.execPath, ["dist/http.js"], {
    env: { ...process.env, CP_DATA_DIR: directory, CP_PORT: "0", CP_PUBLIC_URL: resource,
      CP_OIDC_ISSUER: base, CP_JWKS_URL: base + "/keys" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(async () => {
    issuer.close();
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    rmSync(directory, { recursive: true, force: true });
  });
  const [output] = await once(child.stdout, "data");
  const url = new URL(`http://127.0.0.1:${Number(output.toString().trim())}/mcp`);
  const token = (subject, audience = resource, expires = "5m", iss = base) =>
    new SignJWT({ scope: "mcp:read" }).setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(iss).setSubject(subject).setAudience(audience).setIssuedAt().setExpirationTime(expires).sign(privateKey);

  for (const invalid of [await token("alice", base), await token("alice", resource, "0s"),
    await token("alice", resource, "5m", "https://example.invalid")]) {
    const response = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${invalid}` } });
    assert.equal(response.status, 401);
  }
  assert.equal((await fetch(url, { method: "POST", headers: { origin: "https://example.invalid" } })).status, 403);
  for (const subject of ["alice", "bob"]) {
    const client = new Client({ name: "test", version: "1" });
    const transport = new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { authorization: `Bearer ${await token(subject)}` } },
    });
    await client.connect(transport);
    try {
      const result = await client.callTool({ name: "list_accounts", arguments: {} });
      assert.equal(result.structuredContent.accounts.length, subject === "alice" ? 1 : 0);
      const denied = await client.callTool({ name: "create_post", arguments: {
        account_id: "123e4567-e89b-42d3-a456-426614174000", content: { platform: "discord", text: "Hello" },
        idempotency_key: "test",
      } });
      assert.match(denied.content[0].text, /INSUFFICIENT_SCOPE/);
    } finally {
      await client.close();
    }
  }
});
