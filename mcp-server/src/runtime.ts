import { Editors } from "./core/editors.js";
import { openBackend } from "@current-phase/self-hosted-backend";
import { requirePermission, type Principal } from "./core/model.js";
import { PublishingService } from "./core/publishing.js";
import { createServer } from "./mcp.js";

export function openRuntime(directory?: string, request: typeof fetch = fetch) {
  const editors = new Editors();
  const backend = openBackend(directory, request);
  return {
    ...backend,
    server: (principal: Principal) => createServer(new PublishingService(principal, backend.accounts, backend.posts), {
      list(query) {
        requirePermission(principal, "mcp:read");
        return backend.media.list(principal.owner, query);
      },
    }, editors.forOwner(principal.owner)),
  };
}
