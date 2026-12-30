import { outcomes, publicPostLink, type DeliveryPost, type deliveryEntry } from "../src/report.js";

type Entry = ReturnType<typeof deliveryEntry>;
const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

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

export function renderEntry(entry: Entry, post: DeliveryPost | undefined, destinationName: string | undefined,
  openLink: (url: string) => Promise<void>, feedback: HTMLElement, refresh?: HTMLButtonElement) {
  const card = document.createElement("li");
  card.className = "delivery-row";
  card.dataset.post = entry.id;
  const header = document.createElement("header");
  header.className = "delivery-info";
  const outcome = outcomes[entry.status];
  const heading = document.createElement("h2");
  heading.className = "delivery-title badge";
  heading.dataset.status = entry.status;
  heading.textContent = outcome.label;
  heading.setAttribute("role", "status");
  if (entry.status === "published") {
    const tick = document.createElement("span");
    tick.className = "delivery-tick";
    tick.setAttribute("aria-hidden", "true");
    tick.textContent = "✓";
    heading.prepend(tick);
  }

  const destination = document.createElement("div");
  destination.className = "delivery-destination";
  destination.dataset.platform = entry.platform;
  const icon = document.createElement("span");
  icon.className = "platform-icon";
  icon.setAttribute("aria-hidden", "true");
  destination.append(icon, destinationName || entry.platform);

  header.append(heading);
  const at = entry.status === "published" ? entry.published_at : entry.status === "scheduled" ? entry.scheduled_at : null;
  if (at) {
    const time = document.createElement("time");
    time.className = "delivery-muted";
    time.dateTime = at;
    time.textContent = formatter.format(new Date(at));
    (refresh ? header : destination).append(time);
  }
  card.append(header);
  if (!refresh) {
    header.append(destination);
    line(card, post ? post.content.title ?? post.content.text : entry.excerpt, "delivery-excerpt excerpt");
  }
  if (entry.status === "failed" || entry.status === "uncertain") line(card, outcome.description);
  if (entry.status === "published" && !entry.external_url) line(card, "The social network did not provide a direct link");

  const history = document.createElement("details");
  history.className = "delivery-history";
  const historyLabel = document.createElement("summary");
  historyLabel.textContent = "Delivery history";
  history.append(historyLabel);
  line(history, outcome.description);
  timestamp(history, "Scheduled", entry.published_at ? entry.scheduled_at : null);
  timestamp(history, "Attempt started", entry.claimed_at);
  if (entry.error_code) line(history, `Code · ${entry.error_code}`);
  if (entry.external_id) line(history, `Publication ID · ${entry.external_id}`);

  const href = publicPostLink(entry.external_url);
  if (href && entry.status === "published") {
    const link = document.createElement("button");
    link.type = "button";
    link.className = "cp-button primary";
    link.textContent = "Open published post ↗";
    link.onclick = async () => {
      try {
        await openLink(href);
      } catch {
        feedback.textContent = "Unable to open the post link";
      }
    };
    card.append(link);
  }
  if (refresh) {
    const footer = document.createElement("div");
    footer.className = "delivery-footer";
    const actions = document.createElement("div");
    actions.className = "delivery-actions";
    actions.append(refresh);
    footer.append(history, actions);
    card.append(footer);
  } else card.append(history);
  return card;
}

// Poll only the read endpoint and stop after a short wait or a terminal state.
export function receiptUpdates(refresh: () => void) {
  let timer: number | undefined;
  let deadline = Date.now() + 60000;
  let pending = false;
  function cancel() {
    pending = false;
    window.clearTimeout(timer);
  }
  function poll() {
    window.clearTimeout(timer);
    if (!pending || document.hidden || Date.now() >= deadline) return;
    timer = window.setTimeout(refresh, 5000);
  }
  document.addEventListener("visibilitychange", poll);
  return {
    reset() { cancel(); deadline = Date.now() + 60000; },
    cancel,
    track(status?: string) {
      pending = status === "queued" || status === "publishing";
      poll();
    },
  };
}
