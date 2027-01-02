import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { composerResource } from "@current-phase/post-composer";
import { platforms, capabilities } from "@current-phase/social-connectors";

test("the sandboxed composer validates text and schedules only after confirmation", { timeout: 30000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CP_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 600 }, timezoneId: "Europe/Moscow" });
  page.setDefaultTimeout(8500);
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:100%"></iframe>');
  const state = {
    accounts: [
      ...platforms.map(platform => ({ id: platform, platform, name: capabilities[platform].name })),
    ],
    account_id: null, post_id: null, expected_revision: null,
    text: "", saved_text: null, can_save: true, can_publish: true,
  };
  await page.evaluate(({ html, state }) => {
    const frame = document.querySelector("iframe");
    window.calls = [];
    window.show = data => frame.contentWindow.postMessage({
      jsonrpc: "2.0", method: "ui/notifications/tool-result",
      params: { content: [], structuredContent: { ...state, ...data } },
    }, "*");
    window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow) return;
      const { method, id, params } = event.data;
      const send = message => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      if (method === "ui/initialize") {
        send({ id, result: {
          protocolVersion: params.protocolVersion,
          hostInfo: { name: "test", version: "1" },
          hostCapabilities: { serverTools: {} },
          hostContext: { theme: "dark", displayMode: "inline", availableDisplayModes: ["inline", "fullscreen"] },
        } });
      }
      if (method === "ui/notifications/initialized") {
        send({ method: "ui/notifications/tool-result", params: { content: [], structuredContent: state } });
      }
      if (method === "ui/request-display-mode") send({ id, result: { mode: params.mode } });
      if (method === "tools/call") {
        if (params.name === "update_publication_calendar") {
          send({id, result:{content:[], structuredContent:{accounts:state.accounts, posts:[], next_after:null}}});
          return;
        }
        window.calls.push(params);
        if (["publish_post", "get_publication_delivery"].includes(params.name)) {
          const sent = params.name === "get_publication_delivery";
          const post = { id: "p", account_id: "telegram", content: { platform: "telegram", text: "Test receipt" },
            status: sent ? "published" : "queued", external_url: sent ? "https://example.test/receipt" : null };
          send({ id, result: { content: [], structuredContent: { post } } });
          return;
        }
        if (params.name === "validate_publications") {
          const entry = {
            platform: "bluesky", destination: "Bluesky", ready: false, text: { count: 301, limit: 300, bytes: 301 },
            issues: [{ field: "text", code: "TEXT_LIMIT", message: "Bluesky allows 300 graphemes", severity: "error" }],
          };
          window.finishCheck = () => send({ id, result: { content: [], structuredContent: { reports: [entry] } } });
          return;
        }
        if (params.name === "schedule_post") {
          window.finishSchedule = () => send({id, result:{content:[], structuredContent:{post:{id:"p",status:"scheduled"}}}});
          return;
        }
        const post = {
          id: "p", revision: 1, account_id: "telegram", content: params.arguments.content,
          status: params.name === "schedule_post" ? "scheduled" : "draft",
        };
        send({ id, result: { content: [], structuredContent: { post } } });
      }
    });
    frame.srcdoc = html;
  }, { html: composerResource.text, state });

  const editor = page.frameLocator("iframe");
  await editor.locator("#text").waitFor();
  assert.equal(await editor.locator("#compare").count(), 0);
  assert.equal(await editor.locator("#comparison").isVisible(), false);
  await page.evaluate(() => window.show({ text: "界".repeat(150), compare_platforms: true }));
  await editor.locator("#comparison").waitFor();
  const comparison = editor.locator("#comparison");
  assert.equal(await comparison.locator(".mp-card").count(), 12);
  assert.match(await comparison.locator('[data-platform="x"] .mp-warning').textContent(), /Text too long/);
  assert.match(await comparison.locator('[data-platform="ghost"] .mp-warning').textContent(), /Add a title/);
  await editor.locator("#text").fill("<b>Draft</b>");
  assert.equal(await comparison.locator('[data-platform="x"] .np-text').textContent(), "<b>Draft</b>");
  assert.equal(await comparison.locator('[data-platform="x"] .np-text b').count(), 0);
  assert.ok(await comparison.evaluate(panel => panel.scrollWidth <= panel.clientWidth));
  await page.evaluate(() => window.show({ text: "<b>Draft</b>" }));
  await comparison.waitFor({ state: "hidden" });
  assert.equal(await comparison.isVisible(), false);
  assert.equal(await editor.locator("#text").inputValue(), "<b>Draft</b>");
  assert.equal(await page.evaluate(() => window.calls.length), 0);
  for (const platform of platforms) {
    await editor.locator("#account").selectOption(platform);
    assert.equal(await editor.locator("#editor .mp-current.native-preview").getAttribute("data-network"), platform);
    assert.equal(await editor.locator("#title").isVisible(), Boolean(capabilities[platform].titleLimit));
    const prefix = capabilities[platform].titleLimit ? "article" : ["telegram","slack","discord"].includes(platform) ? "message" : "feed";
    assert.equal(await editor.locator("#editor .mp-current .native." + prefix + "-" + platform).count(), 1);
    assert.ok(await editor.locator("#editor .mp-current .native").evaluate(el => el.scrollWidth <= el.clientWidth + 1), platform);
  }
  const stack = editor.locator("#account-previews");
  const next = stack.locator(".next .post-neighbor");
  const following = await stack.locator(".next .native-preview").getAttribute("data-network");
  await next.click();
  assert.equal(await editor.locator("#account").inputValue(), following);
  const previous = await stack.locator(".previous .native-preview").getAttribute("data-network");
  await stack.evaluate(node => {
    node.dispatchEvent(new PointerEvent("pointerdown", { isPrimary: true, clientX: 40 }));
    node.dispatchEvent(new PointerEvent("pointerup", { isPrimary: true, clientX: 130 }));
  });
  assert.equal(await editor.locator("#account").inputValue(), previous);
  await editor.locator("#composer-fullscreen").click();
  await next.waitFor({ state: "hidden" });
  assert.equal(await editor.locator("#composer").getAttribute("data-display-mode"), "fullscreen");
  await editor.locator("#composer-fullscreen").click();
  await next.waitFor();
  assert.equal(await editor.locator("#text").inputValue(), "<b>Draft</b>");
  await editor.locator("#account").selectOption("ghost");
  await editor.locator("#text").fill("Article body");
  assert.equal(await editor.locator("#save").isDisabled(), true);
  await editor.locator("#title").fill("Release notes");
  assert.equal(await editor.locator("#save").isEnabled(), true);
  await editor.locator("#account").selectOption("bluesky");
  const heights = await editor.locator("#text").evaluate(input => ["", "A", "A".repeat(5000)].map(value => {
    input.value = value;
    input.dispatchEvent(new Event("input"));
    return input.offsetHeight;
  }));
  assert.equal(heights[0], heights[1]);
  assert.ok(heights[2] <= 400);
  await editor.locator("#text").fill("a".repeat(301));
  const editorHeight = await editor.locator("main#composer").evaluate(node => node.offsetHeight);
  await editor.locator("#quality-check").click();
  await page.waitForFunction(() => Boolean(window.finishCheck));
  assert.equal(await editor.locator("#editor").isVisible(), true);
  assert.equal(await editor.locator("main#composer").evaluate(node => node.offsetHeight), editorHeight);
  await page.evaluate(() => window.finishCheck());
  await editor.locator("#quality-report").getByText("Needs changes").waitFor();
  assert.equal(await editor.locator("#editor").isVisible(), false);
  await editor.locator("#back-to-editor").click();
  const inspection = await page.evaluate(() => window.calls.splice(0));
  assert.deepEqual(inspection.map(call => call.name), ["validate_publications"]);
  assert.equal(inspection[0].arguments.content.text.length, 301);
  assert.equal(await editor.locator("#save").isDisabled(), true);
  await editor.locator("#account").selectOption("bluesky");
  assert.equal(await editor.locator("#save").isDisabled(), true);
  await editor.locator("#account").selectOption("telegram");
  assert.equal(await editor.locator("#quality-report").isVisible(), false);
  await editor.locator("#text").fill("Hello, Telegram!");
  const telegramMessage = editor.locator("#editor .np-telegram-message");
  assert.equal(await telegramMessage.locator("#text").inputValue(), "Hello, Telegram!");
  assert.match(await telegramMessage.locator("time").textContent(), /^\d{2}:\d{2}$/);
  assert.notEqual(await telegramMessage.evaluate(el => getComputedStyle(el).backgroundColor),
    await telegramMessage.evaluate(el => getComputedStyle(el.parentElement).backgroundColor));
  await editor.locator("#schedule").click();
  assert.equal(await page.evaluate(() => window.calls.length), 0);
  await editor.locator("#panel").waitFor();
  assert.equal(await editor.locator("#days button").count(), 7);
  assert.equal(await editor.locator(".filters").isVisible(), false);
  assert.equal(await editor.locator(".agenda").isVisible(), false);
  await editor.locator("#back-editor").click();
  assert.equal(await editor.locator("#text").inputValue(), "Hello, Telegram!");
  await page.evaluate(() => window.show({ account_id: "telegram", text: "Hello, Telegram!",
    schedule: { publish_at: "2099-01-02T04:04:00+04:00" } }));
  await editor.locator('[data-day="2099-01-02"][aria-pressed=true]').waitFor();
  assert.equal(await editor.locator("#publication-time").inputValue(), "03:04");
  assert.equal(await page.evaluate(() => window.calls.length), 0);
  await editor.locator("#schedule-confirm").click();
  await page.waitForFunction(() => Boolean(window.finishSchedule));
  assert.equal(await editor.locator("#panel").isVisible(), true);
  assert.equal(await editor.locator("#schedule-confirm").isDisabled(), true);
  await page.evaluate(() => window.finishSchedule());
  await editor.locator("#status").filter({ hasText: "Scheduled" }).waitFor();
  const calls = await page.evaluate(() => window.calls);
  assert.deepEqual(calls.map(call => call.name), ["create_post", "schedule_post"]);
  assert.equal(calls[0].arguments.account_id, "telegram");
  assert.deepEqual(calls[1].arguments, {
    post_id: "p", expected_revision: 1, confirm_publish: true, publish_at: "2099-01-02T00:04:00.000Z",
  });
  assert.ok(await editor.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));

  await page.evaluate(() => window.show({ text: "Test receipt", saved_text: "Test receipt",
    account_id: "telegram", post_id: "p", expected_revision: 1 }));
  await editor.locator("#publish").click();
  await editor.locator("#confirm").click();
  await editor.locator('.delivery-title[data-status="queued"]').waitFor();
  assert.equal(await editor.getByRole("button", {name: "Open published post"}).count(), 0);
  assert.equal(await editor.getByRole("button", {name: "Refresh status"}).count(), 1);
  assert.equal(await editor.locator("#text").isVisible(), true);
  assert.equal(await editor.locator("#text").isEditable(), false);
  await editor.locator('.delivery-title[data-status="published"]').waitFor();
  await editor.getByText("Open published post ↗").waitFor();
  assert.deepEqual(await page.evaluate(() => window.calls.slice(2).map(c => c.name)), ["publish_post", "get_publication_delivery"]);
  assert.ok(await editor.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));

  await page.evaluate(state => {
    document.querySelector("iframe").contentWindow.postMessage({
      jsonrpc: "2.0", method: "ui/notifications/tool-result",
      params: { content: [], structuredContent: state },
    }, "*");
  }, { ...state, text: "Preview without connections", accounts: [], compare_platforms: true });
  await editor.locator("#feedback").filter({ hasText: "Connect a social account" }).waitFor();
  await comparison.waitFor();
  assert.equal(await comparison.locator(".mp-card").count(), 12);
  assert.equal(await comparison.locator('[data-platform="x"] .np-text').textContent(), "Preview without connections");

  await page.evaluate(state => {
    document.querySelector("iframe").contentWindow.postMessage({
      jsonrpc: "2.0", method: "ui/notifications/tool-result",
      params: { content: [], structuredContent: state },
    }, "*");
  }, {
    ...state, post_id: "disconnected-draft", account_id: "telegram", expected_revision: 3,
    text: "Existing draft", saved_text: "Existing draft", destination_available: false, can_publish: false,
  });
  await editor.locator("#feedback").filter({ hasText: "The original account is disconnected" }).waitFor();
  await editor.locator("#text").fill("Updated draft");
  assert.equal(await editor.locator("#save").isEnabled(), true);
  assert.equal(await editor.locator("#publish").isDisabled(), true);
});
