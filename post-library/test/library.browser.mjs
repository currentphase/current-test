import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import { libraryResource } from "@current-phase/post-library";

test("the mobile library searches, paginates and opens full post details", { timeout: 20000 }, async t => {
  const browser = await chromium.launch({ executablePath: process.env.CP_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  page.setDefaultTimeout(5000);
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:100%;height:100%"></iframe>');
  await page.evaluate(html => {
    const frame = document.querySelector("iframe");
    const entry = { id: "one", account_id: "a", status: "draft", content: { platform: "bluesky", text: "First draft" } };
    const state = {
      accounts: [{ id: "a", name: "News", platform: "bluesky" }],
      platforms: [{ id: "bluesky", name: "Bluesky" }],
      filters: {}, posts: [entry], next_before: "one",
    };
    window.calls = [];
    window.showAccounts = accounts => frame.contentWindow.postMessage({
      jsonrpc: "2.0", method: "ui/notifications/tool-result",
      params: { content: [], structuredContent: { view: "accounts", accounts, platforms: state.platforms } },
    }, "*");
    window.addEventListener("message", event => {
      if (event.source !== frame.contentWindow) return;
      const { method, id, params } = event.data;
      const send = message => frame.contentWindow.postMessage({ jsonrpc: "2.0", ...message }, "*");
      if (method === "ui/initialize") send({ id, result: {
        protocolVersion: params.protocolVersion, hostInfo: { name: "test", version: "1" },
        hostCapabilities: { serverTools: {} }, hostContext: {},
      } });
      if (method === "ui/notifications/initialized") send({
        method: "ui/notifications/tool-result", params: { content: [], structuredContent: state },
      });
      if (method === "tools/call") {
        window.calls.push(params);
        const args = params.arguments;
        const second = { ...entry, id: "two", content: { ...entry.content, text: "Second draft" } };
        const data = params.name === "get_publication_delivery" ? {
          post: { ...second, content: { ...second.content, text: "<strong>Full draft</strong>" } },
        } : args.before ? { ...state, posts: [second], next_before: null }
          : { ...state, filters: args, posts: [entry] };
        send({ id, result: { content: [], structuredContent: data } });
      }
    });
    frame.srcdoc = html;
  }, libraryResource.text);

  const library = page.frameLocator("iframe");
  await library.locator("#search").fill("draft");
  await library.locator("#search").press("Enter");
  await library.locator("#filter-toggle").click();
  await library.locator("#platform").selectOption("bluesky");
  await library.locator("#more").click();
  await library.locator('[data-post="two"]').click();
  await library.locator("#body").filter({ hasText: "<strong>Full draft</strong>" }).waitFor();
  assert.equal(await library.locator("#body strong").count(), 0);
  await library.locator("#back").click();
  assert.equal(await library.locator("#search").inputValue(), "draft");
  assert.equal(await library.locator("#platform").inputValue(), "bluesky");
  assert.ok(await library.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));
  const calls = await page.evaluate(() => window.calls);
  const pagination = calls.find(call => call.arguments.before);
  assert.equal(pagination.arguments.search, "draft");
  assert.equal(pagination.arguments.platform, "bluesky");
  assert.equal(calls.at(-1).name, "get_publication_delivery");
  assert.equal(calls.at(-1).arguments.post_id, "two");

  await page.evaluate(() => document.querySelector("iframe").contentWindow.postMessage({
    jsonrpc: "2.0", method: "ui/notifications/tool-result", params: { content: [], structuredContent: {
      view:"accounts", intent:"launch", accounts:[], platforms:[{id:"bluesky", name:"Bluesky"}],
    }},
  }, "*"));
  await library.locator("#connect-help").waitFor();
  await library.locator(".connect-network").click();
  assert.match(await library.locator("#connect-command").textContent(), /-e CP_OIDC_SUBJECT='YOUR_USER_ID' mcp node/);
  assert.match(await library.locator("#connect-command").textContent(), /connect bluesky HANDLE$/);
  await library.locator("#provider-back").click();
  await page.evaluate(() => window.showAccounts([]));
  await library.locator("#hint").filter({ hasText: "No accounts" }).waitFor();
  await page.evaluate(() => window.showAccounts([{ id: "a", name: "<b>News</b>", platform: "bluesky" }]));
  const card = library.locator(".workspace-account");
  await card.waitFor();
  assert.equal(await library.locator("#connect-help").isVisible(), false);
  assert.equal(await card.locator("strong").textContent(), "<b>News</b>");
  assert.match(await card.locator(".platform-icon").evaluate(el => getComputedStyle(el, "::before").maskImage), /data:image/);
  await card.click();
  await library.locator("#profile-heading").waitFor();
  await library.getByRole("button", {name:/Drafts.*View saved posts/}).click();
  await library.locator("#all-accounts").waitFor();
  assert.equal(await library.locator("#account").inputValue(), "a");
  const selected = await page.evaluate(() => window.calls.at(-1));
  assert.equal(selected.name, "open_post_library");
  assert.deepEqual(selected.arguments, { account_id: "a", status:"draft" });
  await library.locator("#all-accounts").click();
  await card.waitFor();
  assert.equal(await library.locator("#connect-help").isVisible(), false);
  assert.ok(await library.locator("body").evaluate(body => body.scrollWidth <= body.clientWidth));
});
