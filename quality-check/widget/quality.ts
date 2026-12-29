import { App } from "@modelcontextprotocol/ext-apps/app-with-deps";
import { renderQualityReport } from "../src/view.js";
import type { QualityReport } from "../src/check.js";

const app = new App({ name: "Current Phase Quality Check", version: "0.1.0" });
const feedback = document.getElementById("feedback")!;
const report = document.getElementById("report")!;

app.ontoolresult = result => {
  const reports = result.structuredContent?.reports as QualityReport[] | undefined;
  if (result.isError || !reports?.length) {
    report.replaceChildren();
    feedback.textContent = "Unable to load the quality report";
    return;
  }
  feedback.textContent = "";
  renderQualityReport(report, reports);
};
void app.connect().catch(() => { feedback.textContent = "Unable to connect to the MCP host"; });
