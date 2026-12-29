import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export * from "./server.js";

const text = readFileSync(new URL("./library.html", import.meta.url), "utf8");
const version = createHash("sha256").update(text).digest("hex").slice(0, 12);
export const mediaResource = {
  uri: `ui://current-phase-community/media-library-${version}.html`,
  mimeType: "text/html;profile=mcp-app",
  text,
};
