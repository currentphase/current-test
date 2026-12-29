import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { dayKey, monthDays, monthRange, monthStart } from "../src/dates.js";
import { entryTime, type CalendarEntry } from "../src/calendar.js";

interface Page {
  from: string;
  account_id: string | null;
  accounts: { id: string; name: string; platform: string }[];
  custom_range: boolean;
  posts: CalendarEntry[];
  next_after: string | null;
}

const app = new App({ name: "Current Phase Publishing Calendar", version: "0.1.0" });
const element = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const accounts = element<HTMLSelectElement>("accounts");
const more = element<HTMLButtonElement>("more");
const days = element("days");
const postsList = element("posts");
const feedback = element("feedback");

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

let month = monthStart(new Date());
let selected = new Date();
let entries: CalendarEntry[] = [];
let nextAfter: string | null = null;
let request = 0;
let loading = false;

function setAccounts(page: Page) {
  const options = page.accounts.map(account => new Option(`${account.name} · ${account.platform}`, account.id));
  if (page.account_id && !page.accounts.some(account => account.id === page.account_id)) {
    options.push(new Option("Selected account", page.account_id));
  }
  accounts.replaceChildren(new Option("All accounts", ""), ...options);
  accounts.value = page.account_id ?? "";
}

function render() {
  element("month").textContent = monthLabel.format(month);
  const { leading, days: dates } = monthDays(month);
  const byDay = new Map<string, CalendarEntry[]>();
  for (const post of entries) {
    const time = entryTime(post);
    if (!time) continue;
    const key = dayKey(new Date(time));
    const items = byDay.get(key) ?? [];
    items.push(post);
    byDay.set(key, items);
  }
  const today = dayKey(new Date());
  const active = dayKey(selected);
  const occupied = document.activeElement?.getAttribute("data-day");
  const cells: HTMLElement[] = [];
  for (let count = 0; count < leading; count++) {
    const blank = document.createElement("span");
    blank.setAttribute("aria-hidden", "true");
    cells.push(blank);
  }
  for (const date of dates) {
    const key = dayKey(date);
    const count = byDay.get(key)?.length ?? 0;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day";
    button.dataset.day = key;
    button.setAttribute("aria-pressed", String(key === active));
    button.setAttribute("aria-label", `${dayLabel.format(date)}, ${count} ${count === 1 ? "post" : "posts"}`);
    if (key === today) button.setAttribute("aria-current", "date");
    const amount = document.createElement("span");
    amount.className = "day-count";
    amount.textContent = count ? String(count) : "";
    button.append(String(date.getDate()), amount);
    button.onclick = () => { selected = date; render(); };
    cells.push(button);
  }
  days.replaceChildren(...cells);
  if (occupied) cells.find(cell => cell.dataset.day === occupied)?.focus();

  element("selected").textContent = dayLabel.format(selected);
  const events = byDay.get(active) ?? [];
  postsList.replaceChildren(...events.map(renderPost));
  element("empty").textContent = events.length || loading ? ""
    : nextAfter ? "No posts loaded for this day yet" : "No publications for this day";
  more.hidden = !nextAfter;
  more.disabled = loading;
}

function renderPost(post: CalendarEntry) {
  const li = document.createElement("li");
  li.className = "event";
  const header = document.createElement("header");
  const time = document.createElement("time");
  time.dateTime = entryTime(post)!;
  time.textContent = timeLabel.format(new Date(time.dateTime));
  const destination = document.createElement("span");
  destination.textContent = Array.from(accounts.options).find(option => option.value === post.account_id)?.text ?? post.content.platform;
  const status = document.createElement("strong");
  status.className = "event-status";
  status.dataset.status = post.status;
  status.textContent = post.status === "uncertain" ? "Delivery uncertain"
    : post.status.charAt(0).toUpperCase() + post.status.slice(1);
  header.append(time, destination, status);
  const title = document.createElement("p");
  title.textContent = post.content.title ?? post.content.text;
  li.append(header, title);
  const url = post.external_url && URL.canParse(post.external_url) ? new URL(post.external_url) : null;
  if (post.status === "published" && url && url.protocol === "https:" && !url.username && !url.password) {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "event-link";
    link.textContent = "View post ↗";
    link.onclick = () => void app.openLink({ url: url.href }).catch(() => {
      feedback.textContent = "Unable to open the publication link";
    });
    li.append(link);
  }
  return li;
}

async function load(after?: string) {
  const id = ++request;
  if (!after) {
    entries = [];
    nextAfter = null;
  }
  loading = true;
  feedback.textContent = "Loading publications…";
  render();
  try {
    const result = await app.callServerTool({
      name: "open_publication_calendar",
      arguments: {
        ...monthRange(month), limit: 50, summary_only: true,
        ...(accounts.value && { account_id: accounts.value }),
        ...(after && { after }),
      },
    });
    if (id !== request) return;
    const page = result.structuredContent as unknown as Page | undefined;
    if (result.isError || !page?.posts) throw new Error("Unable to load publications");
    const seen = new Set(entries.map(post => post.id));
    entries.push(...page.posts.filter(post => !seen.has(post.id)));
    nextAfter = page.next_after;
    if (!after) setAccounts(page);
    feedback.textContent = "";
  } catch {
    if (id === request) feedback.textContent = "Unable to load publications. Refresh to try again";
  } finally {
    if (id === request) {
      loading = false;
      render();
    }
  }
}

function navigate(date: Date) {
  selected = date;
  month = monthStart(date);
  void load();
}

element("prev").onclick = () => navigate(monthStart(month, -1));
element("next").onclick = () => navigate(monthStart(month, 1));
element("today").onclick = () => navigate(new Date());
accounts.onchange = () => void load();
element("refresh").onclick = () => void load();
more.onclick = () => { if (!loading && nextAfter) void load(nextAfter); };

app.ontoolresult = result => {
  const page = result.structuredContent as unknown as Page | undefined;
  if (result.isError || !page?.posts) {
    feedback.textContent = "Unable to open the calendar";
    return;
  }
  setAccounts(page);
  element("timezone").textContent = Intl.DateTimeFormat().resolvedOptions().timeZone;
  element("calendar").hidden = false;
  navigate(page.custom_range ? new Date(page.from) : new Date());
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
