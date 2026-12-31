import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { deliveryResource } from "@current-phase/delivery-report";

test("mobile report distinguishes receipts, refreshes and opens only a provider link", { timeout: 30000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CP_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  page.setDefaultTimeout(8500);
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:100%"></iframe>');
  await page.evaluate(html => {
    const frame = document.querySelector("iframe");
    const shared = { account_id: "a", platform: "telegram", claimed_at: "2026-03-01T10:00:00Z", excerpt: "<b>Post</b>" };
    const published = { ...shared, id: "one", status: "published", published_at: "2026-03-01T10:00:01Z",
      external_url: "https://t.me/news/1", external_id: "1" };
    const uncertain = { ...shared, id: "two", status: "uncertain", error_code: "NETWORK_ERROR" };
    const initial = {
      accounts: [{ id: "a", name: "News", platform: "telegram" }],
      entries: [published, uncertain], filters: {}, post_id: null, next_before: null,
    };
    window.calls = [];
    window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow) return;
      const { method, id, params } = event.data;
      const send = message => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      const payload = structuredContent => ({ content: [], structuredContent });
      if (method === "ui/initialize") send({ id, result: {
        protocolVersion: params.protocolVersion, hostInfo: { name: "test", version: "1" },
        hostCapabilities: { serverTools: {}, openLinks: {} }, hostContext: {},
      } });
      if (method === "ui/notifications/initialized") send({
        method: "ui/notifications/tool-result", params: payload(initial),
      });
      if (method === "tools/call") {
        window.calls.push({ method, ...params });
        if (params.arguments.post_id === "one") {
          window.finishRefresh = () => send({ id, result: payload({ ...initial, post_id: "one", entries: [published] }) });
          return;
        }
        send({ id, result: payload({ ...initial, entries: [uncertain], filters: params.arguments }) });
      }
      if (method === "ui/open-link") {
        window.calls.push({ method, ...params });
        send({ id, result: {} });
      }
    });
    frame.srcdoc = html;
  }, deliveryResource.text);
  const widget = page.frameLocator("iframe");
  await widget.locator('.badge[data-status="uncertain"]').filter({ hasText: "Delivery unconfirmed" }).waitFor();
  await widget.locator('.badge[data-status="published"]').filter({ hasText: "Published" }).waitFor();
  assert.equal(await widget.locator(".excerpt b").count(), 0);
  assert.equal(await widget.getByRole("button", { name: "Open published post" }).count(), 1);
  await widget.getByRole("button", { name: "Open published post" }).click();
  await page.waitForFunction(() => window.calls.some(item => item.url === "https://t.me/news/1"));
  await widget.locator("#status").selectOption("uncertain");
  await widget.locator('[data-post="one"]').waitFor({ state: "detached" });
  assert.equal(await widget.getByRole("button", { name: "Open published post" }).count(), 0);
  await widget.locator("#refresh").click();
  await page.waitForFunction(() => window.calls.filter(item => item.method === "tools/call").length === 2);
  const calls = await page.evaluate(() => window.calls);
  assert.equal(calls.at(-1).name, "get_publication_delivery");
  assert.equal(calls.at(-1).arguments.status, "uncertain");
  assert.ok(await widget.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));

  await page.evaluate(() => document.querySelector("iframe").contentWindow.postMessage({
    jsonrpc: "2.0", method: "ui/notifications/tool-result",
    params: { content: [], structuredContent: { post: {
      id: "one", account_id: "a", status: "queued", content: { platform: "telegram", text: "Test post" },
    } } },
  }, "*"));
  await widget.locator('.delivery-title[data-status="queued"]').waitFor();
  assert.equal(await widget.locator(".delivery-footer .delivery-actions").count(), 0);
  assert.equal(await widget.locator(".delivery-info .delivery-actions #refresh").count(), 1);
  assert.equal(await widget.locator("#refresh").count(), 1);
  const queuedHeight = await widget.locator("main").evaluate(node => node.offsetHeight);
  await page.waitForFunction(() => Boolean(window.finishRefresh));
  assert.equal(await widget.locator("main").evaluate(node => node.offsetHeight), queuedHeight);
  assert.equal(await widget.locator("#feedback").textContent(), "");
  await page.evaluate(() => window.finishRefresh());
  await widget.locator('.delivery-title[data-status="published"]').waitFor();
  assert.equal(await widget.getByRole("button", { name: "Open published post" }).count(), 1);
  const refresh = await page.evaluate(() => window.calls.at(-1));
  assert.equal(refresh.name, "get_publication_delivery");
  assert.deepEqual(refresh.arguments, { post_id: "one" });
});
