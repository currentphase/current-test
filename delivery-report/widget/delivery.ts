import { receiptUpdates, renderEntry } from "./card.js";
import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { deliveryStatuses, outcomes, deliveryEntry, type DeliveryPost, type DeliveryReport } from "../src/report.js";

type Page = ReturnType<DeliveryReport<DeliveryPost>["read"]>;

const app = new App({ name: "Current Phase Delivery Report", version: "0.1.0" });
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const accounts = element<HTMLSelectElement>("account");
const status = element<HTMLSelectElement>("status");
const entries = element("entries");
const feedback = element("feedback");
const more = element<HTMLButtonElement>("more");


let single: string | null = null;
let before: string | null = null;
let filters: Page["filters"] = {};
let request = 0;
let names = new Map<string, string>();

const updates = receiptUpdates(() => void load());
async function openLink(url: string) {
  if ((await app.openLink({ url })).isError) throw new Error("Cannot open link");
}

function render(page: Page, append = false) {
  if (!append) {
    before = null;
    single = page.post_id;
    filters = page.filters;
    element("filters").hidden = !!single;
    element("delivery-header").hidden = !!single;
    element("filters").parentElement!.hidden = !!single;
    element("delivery-header").append(element("delivery-actions"));
    names = new Map(page.accounts.map(account => [account.id, `${account.name} · ${account.platform}`]));
    accounts.replaceChildren(new Option("All accounts", ""), ...Array.from(names, ([id, name]) => new Option(name, id)));
    if (filters.account_id && !names.has(filters.account_id)) {
      accounts.add(new Option("Selected account", filters.account_id));
    }
    accounts.value = filters.account_id ?? "";
    status.replaceChildren(new Option("All statuses", ""), ...deliveryStatuses.map(item => new Option(outcomes[item].label, item)));
    status.value = filters.status ?? "";
    entries.replaceChildren();
  }
  const visible = new Set(Array.from(entries.children, child => (child as HTMLElement).dataset.post));
  entries.append(...page.entries.filter(entry => !visible.has(entry.id)).map(entry => renderEntry(entry, page.post, names.get(entry.account_id), openLink, feedback)));
  if (single) {
    const info = entries.querySelector(".delivery-info");
    if (info) info.append(element("delivery-actions"));
    else element("delivery-header").hidden = false;
  }
  updates.track(single ? page.entries[0]?.status : undefined);
  before = page.next_before;
  more.hidden = !before;
  more.disabled = false;
  feedback.textContent = entries.children.length ? "" : "No deliveries match these filters";
}

async function load(cursor?: string) {
  updates.cancel();
  const current = ++request;
  more.setAttribute("aria-busy", "true");
  more.disabled = true;
  try {
    const args = single ? { post_id: single }
      : cursor ? { ...filters, before: cursor }
      : { account_id: accounts.value || undefined, status: status.value || undefined };
    const result = await app.callServerTool({ name: "get_publication_delivery", arguments: args });
    if (current !== request) return;
    const page = result.structuredContent as unknown as Page | undefined;
    if (result.isError || !page?.entries) throw new Error("Missing delivery status");
    render(page, Boolean(cursor));
  } catch {
    if (current === request) {
      feedback.textContent = "Unable to load delivery status. Try refreshing";
      more.disabled = false;
    }
  } finally {
    if (current === request) more.removeAttribute("aria-busy");
  }
}

accounts.onchange = status.onchange = () => void load();
element("refresh").onclick = () => { updates.reset(); void load(); };
more.onclick = () => { if (before) void load(before); };
app.ontoolresult = result => {
  more.removeAttribute("aria-busy");
  updates.reset();
  request++;
  let page = result.structuredContent as unknown as Page | undefined;
  if (page?.post && !page.entries) {
    const post = page.post;
    page = { post, post_id: post.id, accounts: [], entries: [deliveryEntry(post)], filters: {}, next_before: null };
  }
  if (result.isError || !page?.entries) {
    feedback.textContent = "Unable to open the delivery report";
    return;
  }
  element("report").hidden = false;
  render(page);
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
