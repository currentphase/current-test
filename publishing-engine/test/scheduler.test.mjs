import assert from "node:assert/strict";
import { test } from "node:test";
import { PublicationScheduler } from "@current-phase/publishing-engine";

test("the scheduler normalizes valid offsets and preserves revision checks in storage", () => {
  const calls = [];
  const scheduler = new PublicationScheduler({
    get(owner, id) {
      assert.deepEqual([owner, id], ["owner", "post"]);
      return { account_id: "one", content: { platform: "bluesky", text: "Hello" } };
    },
    submit: (...args) => calls.push(args),
    cancel: (...args) => calls.push(args),
  }, (...args) => assert.deepEqual(args, ["owner", "one"]));
  const now = new Date("2026-03-01T10:00:00Z");
  scheduler.submit("owner", "post", 3, "2026-03-02T10:00:00+03:00", now);
  scheduler.submit("owner", "post", 4, undefined, now);
  scheduler.cancel("owner", "post", 5);
  assert.throws(() => scheduler.submit("owner", "post", 6, "2026-03-02T12:00:00", now), { code: "INVALID_DATE" });
  assert.throws(() => scheduler.submit("owner", "post", 6, "2026-03-01T09:00:00Z", now), { code: "INVALID_DATE" });
  assert.deepEqual(calls, [
    ["owner", "post", 3, "2026-03-02T07:00:00.000Z"],
    ["owner", "post", 4, null],
    ["owner", "post", 5],
  ]);
});

test("content rejected by the connector contract never enters the queue", () => {
  const scheduler = new PublicationScheduler({
    get: () => ({ account_id: "one", content: { platform: "ghost", text: "Missing title" } }),
    submit: () => assert.fail("Invalid draft was submitted"),
  }, () => {});
  assert.throws(() => scheduler.submit("owner", "post", 1), { code: "TITLE_REQUIRED" });
});
