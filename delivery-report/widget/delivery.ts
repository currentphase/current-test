import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { deliveryStatuses, outcomes, publicPostLink, type DeliveryPost, type DeliveryReport } from "../src/report.js";

type Page = ReturnType<DeliveryReport<DeliveryPost>["read"]>;
type Entry = Page["entries"][number];

const app = new App({ name: "Current Phase Delivery Report", version: "0.1.0" });
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const accounts = element<HTMLSelectElement>("account");
const status = element<HTMLSelectElement>("status");
const entries = element("entries");
const feedback = element("feedback");
const more = element<HTMLButtonElement>("more");
const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

let single: string | null = null;
let before: string | null = null;
let filters: Page["filters"] = {};
let request = 0;
let names = new Map<string, string>();

function line(card: HTMLElement, value: string, style = "delivery-muted") {
  const text = document.createElement("p");
  text.className = style;
  text.textContent = value;
  card.append(text);
}

function timestamp(card: HTMLElement, label: string, value: string | null) {
  if (!value) return;
  const time = new Date(value);
  if (!Number.isNaN(time.getTime())) line(card, `${label} · ${formatter.format(time)}`);
}

function renderEntry(entry: Entry, post?: Page["post"]) {
  const card = document.createElement("li");
  card.className = "delivery-row";
  card.dataset.post = entry.id;
  const header = document.createElement("header");
  header.className = "delivery-info";
  const outcome = outcomes[entry.status];
  const heading = document.createElement("h2");
  heading.className = "delivery-title badge";
  heading.dataset.status = entry.status;
  const indicator = document.createElement("span");
  indicator.className = "delivery-tick";
  indicator.setAttribute("aria-hidden", "true");
  indicator.textContent = entry.status === "published" ? "✓" : "!";
  heading.append(indicator, outcome.label);

  const destination = document.createElement("div");
  destination.className = "delivery-destination";
  destination.dataset.platform = entry.platform;
  const icon = document.createElement("span");
  icon.className = "platform-icon";
  icon.setAttribute("aria-hidden", "true");
  destination.append(icon, names.get(entry.account_id) || entry.platform);

  header.append(heading);
  card.append(header, destination);
  line(card, post ? post.content.title ?? post.content.text : entry.excerpt, "delivery-excerpt excerpt");
  line(card, outcome.description);
  timestamp(card, entry.published_at ? "Published" : "Scheduled", entry.published_at ?? entry.scheduled_at);

  const history = document.createElement("details");
  history.className = "delivery-history";
  const historyLabel = document.createElement("summary");
  historyLabel.textContent = "Delivery details";
  history.append(historyLabel);
  timestamp(history, "Scheduled", entry.published_at ? entry.scheduled_at : null);
  timestamp(history, "Attempt started", entry.claimed_at);
  if (entry.error_code) line(history, `Code · ${entry.error_code}`);
  if (entry.external_id) line(history, `Publication ID · ${entry.external_id}`);

  const href = publicPostLink(entry.external_url);
  if (href && entry.status === "published") {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "cp-button primary";
    link.textContent = "View post ↗";
    link.onclick = async () => {
      try {
        const response = await app.openLink({ url: href });
        if (response.isError) feedback.textContent = "Unable to open the post link";
      } catch {
        feedback.textContent = "Unable to open the post link";
      }
    };
    const actions = document.createElement("div");
    actions.className = "delivery-actions";
    actions.append(link);
    header.append(actions);
  }
  if (history.childElementCount > 1) card.append(history);
  return card;
}

function render(page: Page, append = false) {
  if (!append) {
    before = null;
    single = page.post_id;
    filters = page.filters;
    element("filters").hidden = !!single;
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
  entries.append(...page.entries.filter(entry => !visible.has(entry.id)).map(entry => renderEntry(entry, page.post)));
  before = page.next_before;
  more.hidden = !before;
  more.disabled = false;
  feedback.textContent = entries.children.length ? "" : "No deliveries match these filters";
}

async function load(cursor?: string) {
  const current = ++request;
  feedback.textContent = "Loading delivery status…";
  more.disabled = true;
  try {
    const args = single ? { post_id: single }
      : cursor ? { ...filters, before: cursor }
      : { account_id: accounts.value || undefined, status: status.value || undefined };
    const result = await app.callServerTool({ name: "open_publication_delivery", arguments: args });
    if (current !== request) return;
    const page = result.structuredContent as unknown as Page | undefined;
    if (result.isError || !page?.entries) throw new Error("Missing delivery status");
    render(page, Boolean(cursor));
  } catch {
    if (current === request) {
      feedback.textContent = "Unable to load delivery status. Try refreshing";
      more.disabled = false;
    }
  }
}

accounts.onchange = status.onchange = () => void load();
element("refresh").onclick = () => void load();
more.onclick = () => { if (before) void load(before); };
app.ontoolresult = result => {
  const page = result.structuredContent as unknown as Page | undefined;
  if (result.isError || !page?.entries) {
    feedback.textContent = "Unable to open the delivery report";
    return;
  }
  request++;
  element("report").hidden = false;
  render(page);
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
