import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export { DeliveryReport, deliveryStatuses, outcomes } from "./report.js";
export type { DeliveryPost, DeliveryQuery, ReportStatus, DeliveryStatus, ReportAccount } from "./report.js";

const text = readFileSync(new URL("./delivery.html", import.meta.url), "utf8");
const version = createHash("sha256").update(text).digest("hex").slice(0, 12);
export const deliveryResource = {
  uri: `ui://current-phase-community/delivery-report-${version}.html`,
  mimeType: "text/html;profile=mcp-app",
  text,
};
