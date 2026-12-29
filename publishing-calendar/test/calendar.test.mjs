import assert from "node:assert/strict";
import { test } from "node:test";
import { PublishingCalendar } from "@current-phase/publishing-calendar";
import { dayKey, monthDays, monthRange } from "../dist/dates.js";

test("local month boundaries follow daylight saving time", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    assert.deepEqual(monthRange(new Date(2026, 2, 15)), {
      from: "2026-03-01T05:00:00.000Z",
      until: "2026-04-01T04:00:00.000Z",
    });
    const february = monthDays(new Date(2028, 1, 15));
    assert.equal(february.leading, 1);
    assert.equal(february.days.length, 29);
    assert.equal(dayKey(february.days.at(-1)), "2028-02-29");
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test("calendar defaults to the current UTC month and uses a lookahead cursor", () => {
  const rows = ["a", "b", "c"].map(id => ({
    id, account_id: "owner-account", content: { platform: "bluesky", text: "A".repeat(300) },
    status: "scheduled", scheduled_at: "2027-01-02T00:00:00Z", published_at: null,
    external_url: null, error_code: null,
  }));
  const calendar = new PublishingCalendar(filter => {
    assert.deepEqual(filter, {
      from: "2027-01-01T00:00:00.000Z", until: "2027-02-01T00:00:00.000Z",
      account_id: "owner-account", before: undefined, limit: 3,
    });
    return rows;
  }, () => []);
  const page = calendar.read({ limit: 2, account_id: "owner-account", summary_only: true }, new Date("2027-01-03T08:00:00Z"));
  assert.equal(page.next_after, "b");
  assert.equal(page.posts.length, 2);
  assert.equal(page.posts[0].content.text.length, 240);
  assert.throws(() => calendar.read({ from: "2027-02-01", until: "2027-01-01", limit: 2 }), { code: "INVALID_DATE" });
});
