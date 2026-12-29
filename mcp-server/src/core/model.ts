export type { Post, PostFilter, PostStatus } from "@current-phase/self-hosted-backend";
export type { Platform } from "@current-phase/social-connectors";
export type Permission = "mcp:read" | "mcp:write" | "mcp:publish";

export interface Principal {
  readonly owner: string;
  readonly permissions: ReadonlySet<string>;
}

export type { DraftInput } from "@current-phase/post-composer";

export class RequestError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

export function requirePermission(principal: Principal, permission: Permission) {
  if (!principal.permissions.has(permission)) {
    throw new RequestError("INSUFFICIENT_SCOPE", `This action requires ${permission}`);
  }
}
