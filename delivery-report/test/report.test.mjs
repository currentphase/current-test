import assert from "node:assert/strict";
import { test } from "node:test";
import { DeliveryReport } from "@current-phase/delivery-report";

const base = {
  id: "one", account_id: "a", content: { platform: "slack", text: "Announcement" },
  status: "published", scheduled_at: null, claimed_at: "2026-10-10T12:00:00Z",
  published_at: "2026-10-10T12:00:01Z", external_id: null, external_url: null, error_code: null,
};

test("a successful acknowledgement can have no external ID or link", () => {
  const report = new DeliveryReport(() => [base], () => base, () => []);
  const single = report.read({ post_id: base.id, limit: 1 });
  assert.equal(single.entries[0].status, "published");
  assert.equal(single.entries[0].external_id, null);
  assert.equal(single.entries[0].external_url, null);
  assert.equal(single.post, base);
});

test("report keeps uncertain outcomes distinct and excludes unsafe links", () => {
  const rows = [
    { ...base, external_url: "javascript:alert(1)" },
    { ...base, id: "two", status: "uncertain", error_code: "WORKER_INTERRUPTED", external_url: "https://example.test/1" },
    { ...base, id: "three" },
  ];
  const report = new DeliveryReport(filter => {
    assert.equal(filter.limit, 3);
    return rows;
  }, () => base, () => []);
  const page = report.read({ limit: 2 });
  assert.equal(page.next_before, "two");
  assert.equal(page.entries[0].external_url, null);
  assert.equal(page.entries[1].status, "uncertain");
  assert.equal(page.entries[1].error_code, "WORKER_INTERRUPTED");
  assert.equal(page.entries[1].external_url, null);
  assert.equal(page.post, undefined);
});
