import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { dayKey, shiftDay, weekRange, weekStart } from "../src/dates.js";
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

const weekLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
const weekdayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

let week = weekStart(new Date());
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
  element("week").textContent = weekLabel.formatRange(week, shiftDay(week, 6));
  const dates = Array.from({ length: 7 }, (_, index) => shiftDay(week, index));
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
    const amount = document.createElement("small");
    amount.textContent = count ? String(count) : "";
    const weekday = document.createElement("span");
    weekday.textContent = weekdayLabel.format(date);
    const number = document.createElement("strong");
    number.textContent = String(date.getDate());
    button.append(weekday, number, amount);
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
  li.className = "post";
  const header = document.createElement("header");
  const time = document.createElement("time");
  time.dateTime = entryTime(post)!;
  time.textContent = timeLabel.format(new Date(time.dateTime));
  const identity = document.createElement("span");
  identity.className = "identity";
  identity.dataset.platform = post.content.platform;
  const icon = document.createElement("span");
  icon.className = "platform-icon";
  icon.setAttribute("aria-hidden", "true");
  const destination = document.createElement("span");
  destination.textContent = Array.from(accounts.options).find(option => option.value === post.account_id)?.text ?? post.content.platform;
  const status = document.createElement("strong");
  status.className = "badge";
  status.dataset.status = post.status;
  status.textContent = post.status === "uncertain" ? "Delivery uncertain"
    : post.status.charAt(0).toUpperCase() + post.status.slice(1);
  identity.append(icon, destination);
  header.append(identity, status);
  const title = document.createElement("p");
  title.textContent = post.content.title ?? post.content.text;
  const copy = document.createElement("div");
  copy.className = "copy";
  copy.append(header, title);
  li.append(time, copy);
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
      name: "update_publication_calendar",
      arguments: {
        ...weekRange(week), limit: 50, summary_only: true,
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
  week = weekStart(date);
  void load();
}

element("prev").onclick = () => navigate(shiftDay(selected, -7));
element("next").onclick = () => navigate(shiftDay(selected, 7));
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
