import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { calendarResource } from "@current-phase/publishing-calendar";

test("calendar browses local dates, filters accounts and loads a second page", { timeout: 20000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CP_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 }, locale: "en-US", timezoneId: "America/New_York" });
  page.setDefaultTimeout(5000);
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:100%"></iframe>');
  await page.evaluate(html => {
    const frame = document.querySelector("iframe");
    const accounts = [{ id: "fixture", platform: "telegram", name: "News" }];
    const state = { accounts, account_id: null, custom_range: true, from: "2026-03-02T05:00:00Z", posts: [] };
    const entry = {
      id: "one", account_id: "fixture", scheduled_at: "2026-03-09T01:00:00Z",
      status: "scheduled", content: { platform: "telegram", text: "<b>Release</b>" },
    };
    window.calls = [];
    window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow) return;
      const { method, id, params } = event.data;
      const send = message => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      if (method === "ui/initialize") {
        send({ id, result: {
          protocolVersion: params.protocolVersion, hostInfo: { name: "test", version: "1" },
          hostCapabilities: { serverTools: {} }, hostContext: {},
        } });
      }
      if (method === "ui/notifications/initialized") {
        send({ method: "ui/notifications/tool-result", params: { content: [], structuredContent: state } });
      }
      if (method === "tools/call") {
        const args = params.arguments;
        window.calls.push({ name: params.name, ...args });
        if (params.name === "schedule_post") {
          send({id, result:{content:[], structuredContent:{post:{id:"draft", status:"scheduled"}}}});
          return;
        }
        const firstWeek = args.from.startsWith("2026-03-02");
        const posts = !firstWeek ? [] : args.after ? [{ ...entry, id: "two", status: "published" }] : [entry];
        send({ id, result: { content: [], structuredContent: {
          ...state, account_id: args.account_id ?? null, posts, next_after: firstWeek && !args.after ? "one" : null,
        } } });
      }
    });
    frame.srcdoc = html;
  }, calendarResource.text);

  const calendar = page.frameLocator("iframe");
  await calendar.locator('[data-day="2026-03-08"]').filter({ hasText: "1" }).click();
  assert.equal(await calendar.locator("#posts .copy strong").textContent(), "<b>Release</b>");
  assert.equal(await calendar.locator("#posts .badge").textContent(), "Scheduled");
  assert.equal(await calendar.locator("#posts b").count(), 0);
  await calendar.locator("#more").click();
  await calendar.locator('[data-status="published"]').waitFor();
  await calendar.locator("#accounts").selectOption("fixture");
  await calendar.locator("#next").click();
  await calendar.locator('#week[aria-label*="Mar 9"]').waitFor();
  await calendar.locator("#empty").filter({ hasText: "No publications for this day" }).waitFor();
  assert.ok(await calendar.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));
  const calls = await page.evaluate(() => window.calls);
  assert.ok(calls.every(call => call.name === "update_publication_calendar"));
  assert.equal(calls[0].from, "2026-03-02T05:00:00.000Z");
  assert.equal(calls[0].until, "2026-03-09T04:00:00.000Z");
  assert.equal(calls[1].after, "one");
  assert.equal(calls.at(-1).account_id, "fixture");

  const beforeBurst = await page.evaluate(() => window.calls.length);
  const navigation = await calendar.locator("#days").evaluate(days => {
    const first = days.firstElementChild;
    const next = document.getElementById("next");
    for (let i = 0; i < 8; i++) next.click();
    return { day: days.firstElementChild.dataset.day, sameButton: first === days.firstElementChild };
  });
  assert.deepEqual(navigation, {day: "2026-05-04", sameButton: true});
  await page.waitForFunction(() => window.calls.at(-1)?.from === "2026-05-04T04:00:00.000Z");
  assert.equal(await page.evaluate(() => window.calls.length), beforeBurst + 1);

  await calendar.locator("#view-toggle").click();
  await calendar.locator("#month button").first().waitFor();
  assert.equal(await calendar.locator("#month button").count(), 31);
  await calendar.locator('#month [data-day="2026-05-15"]').click();
  await calendar.locator("#view-toggle").click();
  await calendar.locator('#days [data-day="2026-05-15"][aria-pressed=true]').waitFor();

  await page.evaluate(() => document.querySelector("iframe").contentWindow.postMessage({
    jsonrpc: "2.0", method:"ui/notifications/tool-result", params: {content: [], structuredContent: {
      accounts:[{id:"fixture",platform:"telegram",name:"News"}], posts:[],
      draft:{post_id:"draft",expected_revision:3,account_id:"fixture",text:"Launch update",can_publish:true},
      publish_at:"2099-01-02T21:00:00-05:00",
    }},
  }, "*"));
  await calendar.locator("#panel").waitFor();
  assert.equal(await calendar.locator("#publication-time").inputValue(), "21:00");
  assert.equal(await page.evaluate(() => window.calls.some(x => x.name === "schedule_post")), false);
  await calendar.locator("#schedule-confirm").click();
  await calendar.locator("#feedback").filter({hasText:"Scheduled for"}).waitFor();
  assert.deepEqual(await page.evaluate(() => window.calls.filter(x => x.name === "schedule_post")), [{
    name:"schedule_post", post_id:"draft", expected_revision:3, confirm_publish:true, publish_at:"2099-01-03T02:00:00.000Z",
  }]);
});
