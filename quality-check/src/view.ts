import type { QualityReport } from "./check.js";
import { capabilities } from "@current-phase/social-connectors/text";

export function renderQualityReport(root: HTMLElement, reports: readonly QualityReport[]) {
  const doc = root.ownerDocument;
  const cards = reports.map(report => {
    const article = doc.createElement("article");
    article.className = "qc-report";

    const header = doc.createElement("header");
    const title = doc.createElement("h3");
    const platform = report.platform && capabilities[report.platform].name;
    title.textContent = [platform, report.destination].filter(Boolean).join(" · ") || "Post unavailable";
    const verdict = doc.createElement("strong");
    verdict.dataset.result = !report.ready ? "blocked" : report.issues.length ? "review" : "passed";
    verdict.textContent = !report.ready ? "Needs changes" : report.issues.length ? "Review" : "Checks passed";
    const identity = doc.createElement("div");
    identity.className = "qc-identity";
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
    if (report.excerpt) {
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
      const list = doc.createElement("ul");
      for (const issue of report.issues) {
        const item = doc.createElement("li");
        item.dataset.severity = issue.severity;
        item.textContent = issue.message;
        list.append(item);
      }
      article.append(list);
    }
    return article;
  });
  root.replaceChildren(...cards);
}
