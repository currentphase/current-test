import assert from "node:assert/strict";
import { test } from "node:test";
import { capabilities, platforms, validateContent } from "@current-phase/social-connectors";
import { TechnicalQualityCheck } from "@current-phase/quality-check";

const check = new TechnicalQualityCheck();

test("all 12 platforms agree with publishing validation at text and title boundaries", () => {
  for (const platform of platforms) {
    const { limit, titleLimit } = capabilities[platform];
    const account = { platform, name: "Fixture" };
    const title = titleLimit ? "a".repeat(titleLimit) : undefined;
    const valid = { platform, text: "a".repeat(limit), title };
    assert.equal(check.check({ content: valid, account }).ready, true);
    assert.doesNotThrow(() => validateContent(valid));
    const invalid = { ...valid, text: valid.text + "a" };
    assert.equal(check.check({ content: invalid, account }).issues[0].code, "TEXT_LIMIT");
    assert.throws(() => validateContent(invalid), { code: "TEXT_LIMIT" });
    if (titleLimit) {
      assert.equal(check.check({ content: { ...valid, title: title + "a" }, account }).issues[0].code, "INVALID_TITLE");
    }
  }
});

test("one report can show independent blocking issues", () => {
  const report = check.check({
    content: { platform: "ghost", text: "" }, account: undefined, publish_at: "2026-01-01T00:00:00Z",
  }, new Date("2026-01-02T00:00:00Z"));
  assert.equal(report.ready, false);
  assert.deepEqual(report.issues.map(issue => issue.code), [
    "ACCOUNT_UNAVAILABLE", "EMPTY_POST", "TITLE_REQUIRED", "INVALID_SCHEDULE",
  ]);
});

test("a due scheduled post gets a warning while a past proposed date blocks", () => {
  const input = {
    content: { platform: "bluesky", text: "Hello" }, account: { name: "Alice", platform: "bluesky" },
    publish_at: "2026-01-01T10:00:00Z", post_id: "one",
  };
  const now = new Date("2026-01-01T10:01:00Z");
  const due = check.check({ ...input, status: "scheduled" }, now);
  assert.deepEqual(due.issues.map(issue => issue.severity), ["warning"]);
  assert.equal(due.excerpt, "Hello");
  assert.equal(check.check({ ...input, status: "draft" }, now).ready, false);
  const bytes = check.check({ ...input, content: { ...input.content, text: "👩‍💻".repeat(300) }, publish_at: undefined });
  assert.equal(bytes.text.count, 300);
  assert.ok(bytes.text.bytes > 3000);
  assert.equal(bytes.ready, false);
});
