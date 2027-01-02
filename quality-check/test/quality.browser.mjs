import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { TechnicalQualityCheck, qualityResource } from "@current-phase/quality-check";

test("the standalone report displays multiple checks safely at mobile width", { timeout: 20000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CP_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 600 } });
  page.setDefaultTimeout(5000);
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:100%"></iframe>');
  const check = new TechnicalQualityCheck();
  const reports = [
    check.check({ content: { platform: "ghost", text: "" }, account: undefined }),
    check.check({ post_id: "one", content: { platform: "discord", text: "<b>Example</b>" },
      account: { name: "Updates", platform: "discord" } }),
  ];
  await page.evaluate(({ html, reports }) => {
    const frame = document.querySelector("iframe");
    window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow) return;
      const { method, id, params } = event.data;
      const send = message => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      if (method === "ui/initialize") send({ id, result: {
        protocolVersion: params.protocolVersion, hostInfo: { name: "test", version: "1" },
        hostCapabilities: {}, hostContext: {},
      } });
      if (method === "ui/notifications/initialized") send({
        method: "ui/notifications/tool-result", params: { content: [], structuredContent: { reports } },
      });
    });
    frame.srcdoc = html;
  }, { html: qualityResource.text, reports });
  const widget = page.frameLocator("iframe");
  await widget.getByText("Choose an active account").waitFor();
  await widget.getByText("Enter an article title").waitFor();
  await widget.getByText("Checks passed").waitFor();
  await widget.getByText("Post preview").last().click();
  assert.equal(await widget.locator(".np-text").textContent(), "<b>Example</b>");
  assert.equal(await widget.locator(".np-text b").count(), 0);
  assert.ok(await widget.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));
});
