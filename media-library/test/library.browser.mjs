import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import sharp from "sharp";
import { mediaResource } from "@current-phase/media-library";

test("the mobile library displays previews, filters images and expands metadata", { timeout: 20000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CP_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  page.setDefaultTimeout(5000);
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:100%"></iframe>');
  const thumb = await sharp({ create: { width: 32, height: 18, channels: 3, background: "#2277ff" } }).webp().toBuffer();
  await page.evaluate(({ html, thumbnail }) => {
    const frame = document.querySelector("iframe");
    const asset = {
      id: "one", name: "<b>Release.png</b>", mime_type: "image/png", width: 1920, height: 1080,
      size: 4000, created_at: "2026-03-01T05:00:00Z",
    };
    const init = { assets: [asset], next_before: "one", filters: {} };
    window.calls = [];
    window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow) return;
      const { method, id, params } = event.data;
      const send = message => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      const payload = (structuredContent, id) => ({
        content: [], structuredContent, _meta: { thumbnails: { [id]: thumbnail } },
      });
      if (method === "ui/initialize") send({ id, result: {
        protocolVersion: params.protocolVersion, hostInfo: { name: "test", version: "1" },
        hostCapabilities: { serverTools: {} }, hostContext: {},
      } });
      if (method === "ui/notifications/initialized") send({
        method: "ui/notifications/tool-result", params: payload(init, "one"),
      });
      if (method === "tools/call") {
        window.calls.push(params);
        const args = params.arguments;
        const data = args.before ? {
          assets: [{ ...asset, id: "two", name: "Download.png" }], next_before: null, filters: args,
        } : { ...init, filters: args };
        send({ id, result: payload(data, args.before ? "two" : "one") });
      }
    });
    frame.srcdoc = html;
  }, { html: mediaResource.text, thumbnail: thumb.toString("base64") });

  const library = page.frameLocator("iframe");
  const first = library.locator('[data-asset="one"]');
  await first.locator("summary").click();
  assert.equal(await first.locator("summary b").count(), 0);
  assert.match(await first.locator(".metadata").innerText(), /1920 × 1080/);
  assert.ok(await first.locator("img").evaluate(async image => {
    await image.decode();
    return image.naturalWidth === 32;
  }));
  await library.locator("#format").selectOption("image/png");
  await library.locator("#more").click();
  await library.locator('[data-asset="two"]').waitFor();
  const calls = await page.evaluate(() => window.calls);
  assert.equal(calls.at(-1).arguments.mime_type, "image/png");
  assert.equal(calls.at(-1).arguments.before, "one");
  assert.ok(await library.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));
});
