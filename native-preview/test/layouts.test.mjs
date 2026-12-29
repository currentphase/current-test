import assert from "node:assert/strict";
import { test } from "node:test";
import { platforms, capabilities } from "@current-phase/social-connectors";
import { layouts } from "@current-phase/native-preview";

test("each connector has a native layout and article layouts match the title contract", () => {
  assert.equal(platforms.length, 12);
  assert.deepEqual(Object.keys(layouts).sort(), [...platforms].sort());
  for (const platform of platforms) {
    assert.equal(layouts[platform].kind === "article", Boolean(capabilities[platform].titleLimit));
  }
});
