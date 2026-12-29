import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export { PostComposer, ComposerError } from "./composer.js";
export type { ComposerInput, DraftInput, DraftStore, EditablePost, PostContent } from "./composer.js";

const html = readFileSync(new URL("./composer.html", import.meta.url), "utf8");
const version = createHash("sha256").update(html).digest("hex").slice(0, 12);

export const composerResource = {
  uri: `ui://current-phase-community/post-composer-${version}.html`,
  mimeType: "text/html;profile=mcp-app",
  text: html,
};
