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
  const month = element("month");
  const toggle = element("view-toggle");
  const postsList = element("posts");
  const feedback = element("feedback");

  const weekLabel = new Intl.DateTimeFormat(editor ? "en-GB" : undefined, { month: "short", day: "numeric", year: "numeric" });
  const weekdayLabel = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const dayLabel = new Intl.DateTimeFormat(editor ? "en-GB" : undefined, { weekday: "long", month: editor ? "short" : "long", day: "numeric" });
  const timeLabel = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", hourCycle: "h23" });
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
  const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "long" });
  let monthView = false;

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

  function renderMonth(byDay: Map<string, CalendarEntry[]>, active: string, today: string) {
    const year = selected.getFullYear(), index = selected.getMonth();
    const first = new Date(year, index, 1);
    const count = new Date(year, index + 1, 0).getDate();
    const nodes: HTMLElement[] = [];
    for (let i = 0; i < 7; i++) {
      const label = document.createElement("span");
      label.className = "weekday";
      label.textContent = weekdayLabel.format(shiftDay(weekStart(first), i)).slice(0, 1);
      nodes.push(label);
    }
    for (let i = 1; i <= count; i++) {
      const date = new Date(year, index, i);
      const key = dayKey(date), total = byDay.get(key)?.length ?? 0;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.day = key;
      button.dataset.today = String(key === today);
      button.disabled = !!editor && key < today;
      button.setAttribute("aria-pressed", String(key === active));
      button.setAttribute("aria-label", `${dayLabel.format(date)}, ${total} ${total === 1 ? "post" : "posts"}`);
      if (i === 1) button.style.gridColumnStart = String((first.getDay() + 6) % 7 + 1);
      if (total) {
        const amount = document.createElement("small");
        amount.textContent = String(total);
        button.append(amount);
      }
      const number = document.createElement("strong");
      number.textContent = String(i);
      button.append(number);
      button.onclick = () => {
        selected = date;
        week = weekStart(date);
        render();
        month.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({preventScroll: true});
      };
      nodes.push(button);
    }
    month.replaceChildren(...nodes);
  }

  function render() {
    const heading = element<HTMLTimeElement>("week");
    const previous = heading.dateTime;
    heading.dateTime = dayKey(selected);
    heading.textContent = dateLabel.format(selected);
    heading.setAttribute("aria-label", weekLabel.formatRange(week, shiftDay(week, 6)));
    if (previous && previous !== heading.dateTime && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      heading.getAnimations().forEach(animation => animation.cancel());
      heading.animate([{opacity: 0, transform: `translateY(${previous < heading.dateTime ? 6 : -6}px)`},
        {opacity: 1, transform: "none"}], {duration: 240, easing: "ease-out"});
    }
    element("range").textContent = monthView ? monthLabel.format(selected) : editor ? "Schedule post" : "Publishing calendar";
    toggle.textContent = monthView ? "Week" : "Month";
    days.hidden = monthView;
    month.hidden = !monthView;
    more.textContent = monthView ? "Load more for this month" : "Load more for this week";
    const now = new Date();
    const period = monthView ? "month" : "week";
    element("prev").setAttribute("aria-label", "Previous " + period);
    element("next").setAttribute("aria-label", "Next " + period);
    element<HTMLButtonElement>("prev").disabled = !!editor && (monthView
      ? dayKey(selected).slice(0, 7) <= dayKey(now).slice(0, 7)
      : dayKey(week) <= dayKey(weekStart(now)));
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
    if (monthView) renderMonth(byDay, active, today);
    cells.forEach(({button, weekday, number, amount}, index) => {
      const date = shiftDay(week, index);
      const key = dayKey(date);
      const count = byDay.get(key)?.length ?? 0;
      if (button.dataset.day !== key) {
        button.dataset.day = key;
        weekday.textContent = weekdayLabel.format(date).slice(0, 1);
        number.textContent = String(date.getDate());
      }
      button.dataset.today = String(key === today);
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
    li.className = "post agenda-post";
    const time = document.createElement("time");
    time.dateTime = entryTime(post)!;
    time.textContent = timeLabel.format(new Date(time.dateTime));
    const identity = document.createElement("span");
    identity.className = "agenda-platform";
    identity.dataset.platform = post.content.platform;
    const icon = document.createElement("span");
    icon.className = "platform-icon";
    icon.setAttribute("aria-hidden", "true");
    const destination = document.createElement("small");
    destination.className = "ellipsis";
    destination.textContent = Array.from(accounts.options).find(option => option.value === post.account_id)?.text ?? post.content.platform;
    const status = document.createElement("strong");
    status.className = "badge";
    status.dataset.status = post.status;
    status.textContent = post.status === "uncertain" ? "Delivery uncertain"
      : post.status.charAt(0).toUpperCase() + post.status.slice(1);
    identity.append(icon);
    const details = document.createElement("span");
    details.className = "agenda-meta";
    details.append(status, time);
    const title = document.createElement("strong");
    title.className = "ellipsis";
    title.textContent = post.content.title ?? post.content.text;
    const copy = document.createElement("div");
    copy.className = "copy";
    copy.append(title, destination);
    li.append(identity, copy, details);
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
          ...(monthView ? {
            from: new Date(selected.getFullYear(), selected.getMonth(), 1).toISOString(),
            until: new Date(selected.getFullYear(), selected.getMonth() + 1, 1).toISOString(),
          } : weekRange(week)), limit: 50, summary_only: true,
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

  function changePeriod(direction: number) {
    let next = shiftDay(selected, direction * 7);
    if (monthView) {
      const year = selected.getFullYear(), index = selected.getMonth() + direction;
      next = new Date(year, index, Math.min(selected.getDate(), new Date(year, index + 1, 0).getDate()));
      if (editor && dayKey(next) < dayKey(new Date())) next = new Date();
    }
    navigate(next);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const grid = monthView ? month : days;
      grid.getAnimations().forEach(animation => animation.cancel());
      grid.animate([{opacity: .3, transform: `translateX(${direction * 12}px)`},
        {opacity: 1, transform: "none"}], {duration: 210, easing: "cubic-bezier(.2,.7,.25,1)"});
    }
  }
  toggle.onclick = () => {
    monthView = !monthView;
    navigate(selected, true);
  };
  element("prev").onclick = () => changePeriod(-1);
  element("next").onclick = () => changePeriod(1);
  element("today").onclick = () => {
    const now = new Date();
    const samePeriod = monthView
      ? dayKey(selected).slice(0, 7) === dayKey(now).slice(0, 7)
      : dayKey(week) === dayKey(weekStart(now));
    if (!samePeriod) return navigate(now);
    if (dayKey(selected) === dayKey(now)) return;
    selected = now;
    week = weekStart(now);
    render();
  };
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
    element("destination").title = editor.text;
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
