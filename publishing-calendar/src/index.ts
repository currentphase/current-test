import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export { CalendarError, PublishingCalendar } from "./calendar.js";
export type { CalendarEntry, CalendarQuery } from "./calendar.js";

const text = readFileSync(new URL("./calendar.html", import.meta.url), "utf8");
const version = createHash("sha256").update(text).digest("hex").slice(0, 12);
export const calendarResource = {
  uri: `ui://current-phase-community/publication-calendar-${version}.html`,
  mimeType: "text/html;profile=mcp-app",
  text,
};
