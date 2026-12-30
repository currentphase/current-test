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
  openLink: (url: string) => Promise<void>, feedback: HTMLElement) {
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
  indicator.textContent = entry.status === "published" ? "✓" : ["queued", "publishing", "scheduled"].includes(entry.status) ? "…" : "!";
  heading.append(indicator, outcome.label);

  const destination = document.createElement("div");
  destination.className = "delivery-destination";
  destination.dataset.platform = entry.platform;
  const icon = document.createElement("span");
  icon.className = "platform-icon";
  icon.setAttribute("aria-hidden", "true");
  destination.append(icon, destinationName || entry.platform);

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
        await openLink(href);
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

// Poll only the read endpoint and stop after a short wait or a terminal state.
export function receiptUpdates(refresh: () => void) {
  let timer: number | undefined;
  let attempts = 0;
  function cancel() { window.clearTimeout(timer); }
  return {
    reset() { cancel(); attempts = 0; },
    cancel,
    track(status?: string) {
      cancel();
      if ((status === "queued" || status === "publishing") && attempts < 6) {
        timer = window.setTimeout(refresh, Math.min(1500 * ++attempts, 5000));
      }
    },
  };
}
