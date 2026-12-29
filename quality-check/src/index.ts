import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export { TechnicalQualityCheck } from "./check.js";
export type { CheckInput, QualityIssue, QualityReport } from "./check.js";

const text = readFileSync(new URL("./quality.html", import.meta.url), "utf8");
const version = createHash("sha256").update(text).digest("hex").slice(0, 12);
export const qualityResource = {
  uri: `ui://current-phase-community/quality-check-${version}.html`,
  mimeType: "text/html;profile=mcp-app",
  text,
};
