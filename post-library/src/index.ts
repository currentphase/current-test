import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export { PostLibrary, postStatuses } from "./library.js";
export type { LibraryAccount, LibraryPost, LibraryQuery, LibraryStatus } from "./library.js";

const text = readFileSync(new URL("./library.html", import.meta.url), "utf8");
const version = createHash("sha256").update(text).digest("hex").slice(0, 12);
export const libraryResource = {
  uri: `ui://current-phase-community/post-library-${version}.html`,
  mimeType: "text/html;profile=mcp-app",
  text,
};
