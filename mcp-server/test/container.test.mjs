import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const settings = {
  CP_DOMAIN: "mcp.test",
  CP_OIDC_ISSUER: "https://login.test",
  CP_JWKS_URL: "https://login.test/keys",
};

function environment(t) {
  const directory = mkdtempSync(join(tmpdir(), "ce-container-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return { CP_CONTAINER: "1", CP_PORT: "0", CP_DATA_DIR: directory };
}

test("container startup names each missing setting and rejects credentials without an owner", t => {
  const env = environment(t);
  for (const [field, value] of Object.entries(settings)) {
    const result = spawnSync(process.execPath, ["dist/http.js"], { env, encoding: "utf8", timeout: 5000 });
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(field));
    env[field] = value;
  }
  const result = spawnSync(process.execPath, ["dist/accounts.js", "list"], { env, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /CP_OIDC_SUBJECT/);
});

test("container reports its HTTPS resource and reuses the storage key after restart", { timeout: 15000 }, async t => {
  const env = { ...environment(t), ...settings };
  async function start() {
    const child = spawn(process.execPath, ["dist/http.js"], { env });
    try {
      const [message] = await Promise.race([
        once(child.stdout, "data"),
        once(child, "exit").then(() => { throw new Error("Server exited before startup"); }),
      ]);
      assert.ok(message.toString().includes("https://mcp.test/mcp"));
      const key = readFileSync(join(env.CP_DATA_DIR, "credentials.key"));
      assert.equal(key.length, 32);
      return key;
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const exited = once(child, "exit");
        child.kill();
        await exited;
      }
    }
  }
  const first = await start();
  assert.ok(first.equals(await start()), "Key changed across restart");
});
