import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { renderQualityReport } from "../src/view.js";
import type { QualityReport } from "../src/check.js";

const app = new App({ name: "Current Phase Quality Check", version: "0.1.0" });
const feedback = document.getElementById("feedback")!;
const report = document.getElementById("report")!;

let checking = false;
app.ontoolresult = result => {
  const reports = result.structuredContent?.reports as QualityReport[] | undefined;
  if (result.isError || !reports?.length) {
    report.replaceChildren();
    feedback.textContent = "Unable to load the quality report";
    return;
  }
  feedback.textContent = "";
  const previews = result._meta?.previews as QualityReport["preview"][] | undefined;
  const query = result._meta?.query as Record<string, unknown> | undefined;
  renderQualityReport(report, reports.map((row, index) => ({ ...row, preview: previews?.[index] ?? row.preview })), {
    canOpen: row => !!(row.post_id || query?.composer_id),
    open: async row => {
      if (checking) return;
      checking = true;
      const target = row.post_id ? "post_id " + row.post_id : "composer_id " + query?.composer_id;
      try {
        const response = await app.sendMessage({
          role: "user", content: [{ type: "text", text: "Open open_post_composer for " + target }],
        });
        if (response.isError) throw new Error();
      } catch {
        feedback.textContent = "Ask your assistant to open this post in the editor";
      } finally {
        checking = false;
      }
    },
    recheck: query ? async () => {
      if (checking) return;
      checking = true;
      feedback.textContent = "Checking posts…";
      try {
        const next = await app.callServerTool({ name: "validate_publications", arguments: query });
        if (next.isError) throw new Error();
        app.ontoolresult?.(next);
      } catch {
        feedback.textContent = "Unable to recheck these posts";
      } finally {
        checking = false;
      }
    } : undefined,
  });
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
