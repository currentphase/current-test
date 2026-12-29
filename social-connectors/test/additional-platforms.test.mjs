import assert from "node:assert/strict";
import { test } from "node:test";
import { createConnectors, validateContent } from "@current-phase/social-connectors";

import { fixtures, heading, input, secret } from "./provider-fixtures.mjs";

for (const [platform, fixture] of Object.entries(fixtures)) {
  test(`${platform} resolves an account and submits the provider's expected payload`, async () => {
    let written = 0;
    const connectors = createConnectors(async (url, options) => {
      assert.equal(options.redirect, "error");
      const body = options.body ? JSON.parse(options.body) : undefined;
      if (platform === "devto") assert.equal(options.headers.get("api-key"), secret);
      else if (platform === "ghost") assert.match(options.headers.get("authorization"), /^Ghost /);
      else if (platform !== "slack") assert.equal(options.headers.get("authorization"), "Bearer " + secret);
      const lookup = fixture.lookup.find(([endpoint]) => endpoint === url);
      if (lookup && !body?.query?.startsWith("mutation")) return Response.json(lookup[1]);
      assert.equal(url, fixture.url);
      if (fixture.check) fixture.check(body);
      else assert.deepEqual(body, fixture.body);
      written++;
      return typeof fixture.result === "string" ? new Response(fixture.result) : Response.json(fixture.result);
    });
    const connector = connectors.get(platform);
    const destination = await connector.connect(fixture.target, fixture.credential ?? secret);
    const receipt = await connector.publish(destination, input, fixture.title);
    assert.equal(receipt.id, fixture.id === null ? null : "101");
    assert.equal(written, 1);
  });
}

test("Hashnode distinguishes an explicit GraphQL rejection from an unknown delivery", async () => {
  let code = "FORBIDDEN";
  const connector = createConnectors(async () => Response.json({
    data: { publishPost: null }, errors: [{ extensions: { code } }],
  })).get("hashnode");
  const destination = { name: "Blog", remoteId: "99", credential: secret };
  await assert.rejects(connector.publish(destination, input, heading), { code: "HASHNODE_REJECTED", uncertain: false });
  code = "UNKNOWN";
  await assert.rejects(connector.publish(destination, input, heading), { code: "INVALID_RECEIPT", uncertain: true });
});

test("article title and weighted X limit are enforced by the shared contract", () => {
  assert.throws(() => validateContent({ platform: "ghost", text: input }), { code: "TITLE_REQUIRED" });
  assert.throws(() => validateContent({ platform: "slack", text: input, title: heading }), { code: "UNSUPPORTED_TITLE" });
  assert.throws(() => validateContent({ platform: "x", text: "界".repeat(141) }), { code: "TEXT_LIMIT" });
  assert.equal(validateContent({ platform: "x", text: "https://example.com/" + "a".repeat(300) }).platform, "x");
});
