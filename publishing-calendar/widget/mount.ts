import { dayKey, shiftDay, weekRange, weekStart } from "../src/dates.js";
import { entryTime, type CalendarEntry } from "../src/calendar.js";

interface CalendarHost {
  openLink(request: { url: string }): Promise<unknown>;
  callServerTool(request: { name: string; arguments: Record<string, unknown> }): Promise<{
    structuredContent?: unknown;
    isError?: boolean;
  }>;
}

export interface Page {
  from: string;
  account_id: string | null;
  accounts: { id: string; name: string; platform: string }[];
  custom_range: boolean;
  posts: CalendarEntry[];
  next_after: string | null;
}


export interface Proposal { day?: string; publish_at?: string }
interface Editor {
  name: string;
  platform: string;
  text: string;
  allowed: boolean;
  close?: () => void;
  confirm: (date: Date) => Promise<void>;
}

export function mountPublicationCalendar(root: Document | ShadowRoot, app: CalendarHost,
  options: Proposal, editor?: Editor, page?: Page) {
  const element = <T extends HTMLElement = HTMLElement>(id: string) => root.getElementById(id) as T;
  const accounts = element<HTMLSelectElement>("accounts");
  const more = element<HTMLButtonElement>("more");
  const days = element("days");
  const postsList = element("posts");
  const feedback = element("feedback");

  const weekLabel = new Intl.DateTimeFormat(editor ? "en-GB" : undefined, { month: "short", day: "numeric", year: "numeric" });
  const weekdayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const dayLabel = new Intl.DateTimeFormat(editor ? "en-GB" : undefined, { weekday: "long", month: editor ? "short" : "long", day: "numeric" });
  const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

  let week = weekStart(new Date());
  let selected = new Date();
  let entries: CalendarEntry[] = [];
  let nextAfter: string | null = null;
  let request = 0;
  let loading = false;
  let disposed = false;

  function setAccounts(page: Page) {
    const options = page.accounts.map(account => new Option(`${account.name} · ${account.platform}`, account.id));
    if (page.account_id && !page.accounts.some(account => account.id === page.account_id)) {
      options.push(new Option("Selected account", page.account_id));
    }
    accounts.replaceChildren(new Option("All accounts", ""), ...options);
    accounts.value = page.account_id ?? "";
  }

  // Keep the seven controls mounted so focus and pointer state survive updates.
  const cells = Array.from({ length: 7 }, (_, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day";
    const weekday = document.createElement("span");
    const number = document.createElement("strong");
    const amount = document.createElement("small");
    button.append(weekday, number, amount);
    button.onclick = () => {
      const date = shiftDay(week, index);
      if (dayKey(selected) === dayKey(date)) return;
      selected = date;
      render();
    };
    return { button, weekday, number, amount };
  });
  days.replaceChildren(...cells.map(cell => cell.button));

  function render() {
    element("week").textContent = weekLabel.formatRange(week, shiftDay(week, 6));
    element<HTMLButtonElement>("prev").disabled = !!editor && dayKey(week) <= dayKey(weekStart(new Date()));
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
    element("schedule-day").textContent = dayLabel.format(selected);
    cells.forEach(({button, weekday, number, amount}, index) => {
      const date = shiftDay(week, index);
      const key = dayKey(date);
      const count = byDay.get(key)?.length ?? 0;
      if (button.dataset.day !== key) {
        button.dataset.day = key;
        weekday.textContent = weekdayLabel.format(date);
        number.textContent = String(date.getDate());
      }
      button.disabled = !!editor && key < today;
      button.setAttribute("aria-pressed", String(key === active));
      button.setAttribute("aria-label", `${dayLabel.format(date)}, ${count} ${count === 1 ? "post" : "posts"}`);
      if (key === today) button.setAttribute("aria-current", "date");
      else button.removeAttribute("aria-current");
      const label = count ? String(count) : "";
      if (amount.textContent !== label) amount.textContent = label;
    });

    element("selected").textContent = dayLabel.format(selected);
    const events = byDay.get(active) ?? [];
    postsList.closest<HTMLElement>(".agenda")!.hidden = !!editor && !events.length && !nextAfter;
    postsList.replaceChildren(...events.map(renderPost));
    element("empty").textContent = events.length ? "" : loading ? "Loading publications…"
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

  let navigationTimer: number | undefined;
  async function load(after?: string) {
    clearTimeout(navigationTimer);
    const id = ++request;
    loading = true;
    more.disabled = true;
    element("calendar").setAttribute("aria-busy", "true");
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
      const page = result.structuredContent as Page | undefined;
      if (result.isError || !page?.posts) throw new Error("Unable to load publications");
      if (!after) entries = [];
      const seen = new Set(entries.map(post => post.id));
      entries.push(...page.posts.filter(post => !seen.has(post.id)));
      nextAfter = page.next_after;
      if (!after) setAccounts(page);
      feedback.textContent = "";
    } catch {
      if (id === request) {
        if (!after) {
          entries = [];
          nextAfter = null;
        }
        feedback.textContent = "Unable to load publications. Refresh to try again";
      }
    } finally {
      if (id === request) {
        element("calendar").removeAttribute("aria-busy");
        loading = false;
        render();
      }
    }
  }

  function navigate(date: Date, immediate = false) {
    selected = date;
    week = weekStart(date);
    // Invalidate in-flight responses now, even while the next fetch is deferred.
    request++;
    clearTimeout(navigationTimer);
    feedback.textContent = "";
    entries = [];
    nextAfter = null;
    loading = true;
    render();
    if (immediate) void load();
    else navigationTimer = window.setTimeout(() => void load(), 120);
  }

  element("prev").onclick = () => navigate(shiftDay(selected, -7));
  element("next").onclick = () => navigate(shiftDay(selected, 7));
  element("today").onclick = () => navigate(new Date());
  accounts.onchange = () => void load();
  element("refresh").onclick = () => void load();
  more.onclick = () => { if (!loading && nextAfter) void load(nextAfter); };


  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  element("timezone").textContent = zone;
  element("calendar").hidden = false;
  if (page) setAccounts(page);
  element("back-editor").hidden = !editor?.close;
  accounts.closest<HTMLElement>(".filters")!.hidden = Boolean(editor);
  element("panel").closest("main")!.classList.toggle("editor", Boolean(editor));
  const proposal = options.publish_at ? new Date(options.publish_at) : null;
  const focus = proposal ?? (options.day ? new Date(options.day + "T12:00") :
    page?.custom_range ? new Date(page.from) : new Date());
  navigate(focus, !editor?.close);
  if (editor) {
    const panel = element("panel");
    panel.hidden = false;
    const back = element<HTMLButtonElement>("back-editor");
    back.onclick = () => editor.close?.();
    element("destination").textContent = editor.name;
    element("network").parentElement!.dataset.platform = editor.platform;
    element("excerpt").textContent = editor.text;
    element("schedule-zone").textContent = zone;
    const time = element<HTMLInputElement>("publication-time");
    const confirm = element<HTMLButtonElement>("schedule-confirm");
    time.disabled = back.disabled = false;
    time.value = "";
    if (proposal) time.value = [proposal.getHours(), proposal.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
    confirm.disabled = !time.validity.valid || !editor.allowed;
    time.oninput = () => {
      const digits = time.value.replace(/\D/g, "").slice(0, 4);
      time.value = digits.length > 2 ? digits.slice(0, 2) + ":" + digits.slice(2) : digits;
      confirm.disabled = !time.validity.valid || !editor.allowed;
    };
    confirm.onclick = async () => {
      if (!time.reportValidity() || confirm.disabled) return;
      const date = new Date(dayKey(selected) + "T" + time.value);
      if (!(+date > Date.now()) || date.getHours() !== Number(time.value.slice(0, 2))) {
        feedback.textContent = "Choose a future date and time";
        return;
      }
      confirm.disabled = time.disabled = back.disabled = true;
      try {
        await editor.confirm(date);
        if (!disposed && !editor.close) {
          await load();
          if (disposed) return;
          panel.hidden = true;
          feedback.textContent = "Scheduled for " + date.toLocaleString();
        }
      } catch {
        if (disposed) return;
        feedback.textContent = "Unable to confirm. Check the post status before trying again";
        confirm.disabled = time.disabled = back.disabled = false;
      }
    };
  }

  return () => {
    disposed = true;
    clearTimeout(navigationTimer);
    request++;
  };
}
