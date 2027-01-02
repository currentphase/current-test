import { NativePreview } from "@current-phase/native-preview";
import type { QualityReport } from "./check.js";
import { capabilities, measureText } from "@current-phase/social-connectors/text";

interface ReportActions {
  open?: (report: QualityReport) => void;
  canOpen?: (report: QualityReport) => boolean;
  recheck?: () => void;
}

const guidance = {
  account: "Choose an account for this platform",
  text: "Edit the post text",
  title: "Edit the article title",
  schedule: "Review the time in the calendar",
  post: "Choose a draft or scheduled post",
};

function postPreview(doc: Document, report: QualityReport) {
  const toggle = doc.createElement("button");
  toggle.className = "quality-preview";
  toggle.type = "button";
  toggle.textContent = "Post preview";
  toggle.setAttribute("aria-expanded", "false");
  const card = doc.createElement("div");
  card.className = "quality-post-preview";
  card.hidden = true;
  toggle.onclick = () => {
    card.hidden = !card.hidden;
    toggle.setAttribute("aria-expanded", String(!card.hidden));
    if (card.hidden || card.firstChild || !report.platform || !report.preview) return;
    const title = doc.createElement("div");
    title.textContent = report.preview.title ?? "";
    const text = doc.createElement("div");
    const lines = report.preview.text.split("\n");
    const tooLong = report.issues.some(issue => issue.code === "TEXT_LIMIT");
    let offset = 0;
    let exceeded = false;
    let nextCheck = report.platform === "x" ? 1 : report.text?.limit ?? 1;
    for (const [index, line] of lines.entries()) {
      if (index) text.append("\n");
      offset += line.length;
      if (tooLong && !exceeded && offset >= nextCheck && line.trim()) {
        const measured = measureText(report.platform, report.preview.text.slice(0, offset));
        exceeded = !measured.valid;
        nextCheck = offset + Math.max(1, measured.limit - measured.count);
      }
      if (exceeded && line.trim()) {
        const mark = doc.createElement("mark");
        mark.className = "quality-highlight-line";
        mark.textContent = line;
        text.append(mark);
      } else text.append(line);
      offset++;
    }
    const preview = new NativePreview(card, title, text);
    preview.update({ platform: report.platform, name: report.destination ?? capabilities[report.platform].name });
  };
  return [toggle, card];
}

export function renderQualityReport(root: HTMLElement, reports: readonly QualityReport[], actions: ReportActions = {}) {
  const doc = root.ownerDocument;
  function button(label: string, action: () => void) {
    const control = doc.createElement("button");
    control.type = "button";
    control.className = "quality-button";
    control.textContent = label;
    control.onclick = action;
    return control;
  }
  const cards = reports.map(report => {
    const article = doc.createElement("article");
    article.className = "qc-report quality-row";

    const header = doc.createElement("header");
    header.className = "quality-row-header";
    const title = doc.createElement("h3");
    const platform = report.platform && capabilities[report.platform].name;
    title.textContent = [platform, report.destination].filter(Boolean).join(" · ") || "Post unavailable";
    const verdict = doc.createElement("strong");
    verdict.className = "quality-status";
    verdict.dataset.status = !report.ready ? "blocked" : report.issues.length ? "warnings" : "ready";
    verdict.textContent = !report.ready ? "Needs changes" : report.issues.length ? "Review" : "Checks passed";
    const identity = doc.createElement("div");
    identity.className = "quality-account";
    if (report.platform) {
      identity.dataset.platform = report.platform;
      const icon = doc.createElement("span");
      icon.className = "platform-icon";
      icon.setAttribute("aria-hidden", "true");
      identity.append(icon);
    }
    identity.append(title);
    header.append(identity, verdict);
    article.append(header);
    if (!report.preview && report.excerpt) {
      const excerpt = doc.createElement("p");
      excerpt.className = "qc-excerpt";
      excerpt.textContent = report.excerpt;
      article.append(excerpt);
    }

    const counts = doc.createElement("p");
    counts.className = "qc-counts";
    counts.textContent = [
      report.text && `Text ${report.text.count} / ${report.text.limit}`,
      report.text?.bytes !== undefined && `${report.text.bytes} / 3000 bytes`,
      report.title && `Title ${report.title.count} / ${report.title.limit}`,
    ].filter(Boolean).join(" · ");
    if (counts.textContent) article.append(counts);

    if (report.issues.length) {
      for (const issue of report.issues) {
        const item = doc.createElement("div");
        item.className = "quality-problem";
        item.dataset.status = issue.severity === "error" ? "blocked" : "warnings";
        const icon = doc.createElement("span");
        icon.className = "quality-problem-icon";
        icon.setAttribute("aria-hidden", "true");
        const copy = doc.createElement("div");
        copy.className = "quality-problem-copy";
        const message = doc.createElement("strong");
        message.textContent = issue.message;
        const hint = doc.createElement("p");
        hint.className = "quality-muted";
        hint.textContent = guidance[issue.field];
        copy.append(message, hint);
        item.append(icon, copy);
        article.append(item);
      }
    }
    if (actions.open && report.platform && (actions.canOpen?.(report) ?? true)) article.append(button("Open post", () => actions.open!(report)));
    if (report.preview && report.platform) article.append(...postPreview(doc, report));
    return article;
  });
  root.classList.add("quality-panel");
  const statuses = [
    { label: "Ready", status: "ready", total: reports.filter(item => item.ready && !item.issues.length).length },
    { label: "Warnings", status: "warnings", total: reports.filter(item => item.ready && item.issues.length).length },
    { label: "Blocked", status: "blocked", total: reports.filter(item => !item.ready).length },
  ];
  const stats = doc.createElement("div");
  stats.className = "quality-stats";
  for (const { label, status, total } of statuses) {
    const stat = doc.createElement("div");
    stat.className = "quality-stat";
    stat.dataset.status = status;
    const count = doc.createElement("strong");
    count.textContent = String(total);
    stat.append(count, label);
    stats.append(stat);
  }
  const total = doc.createElement("p");
  total.className = "quality-muted";
  total.textContent = reports.length + " checked";
  const heading = doc.createElement("div");
  heading.className = "quality-heading";
  const label = doc.createElement("h2");
  label.textContent = "Quality Check";
  heading.append(label, total);
  if (actions.recheck) heading.append(button("Recheck", actions.recheck));
  const list = doc.createElement("div");
  list.className = "quality-rows";
  list.append(...cards);
  root.replaceChildren(heading, stats, list);
}
