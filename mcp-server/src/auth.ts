import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Principal } from "./core/model.js";

function endpoint(value: string | undefined, name: string) {
  if (!value) throw new Error(`Missing ${name}`);
  if (!URL.canParse(value)) throw new Error(`Invalid ${name}. Expected an HTTPS URL`);
  const url = new URL(value);
  const local = process.env.CP_CONTAINER !== "1" && url.protocol === "http:" && url.hostname === "127.0.0.1";
  if ((!local && url.protocol !== "https:") || url.username || url.password || url.search || url.hash) {
    throw new Error(`Invalid ${name}`);
  }
  return value;
}

export function ownerForSubject(subject: string) {
  const issuer = endpoint(process.env.CP_OIDC_ISSUER, "CP_OIDC_ISSUER");
  return JSON.stringify([issuer, subject]);
}

export class TokenVerifier {
  readonly issuer = endpoint(process.env.CP_OIDC_ISSUER, "CP_OIDC_ISSUER");
  readonly resource = endpoint(process.env.CP_PUBLIC_URL, "CP_PUBLIC_URL");
  private readonly keys = createRemoteJWKSet(new URL(endpoint(process.env.CP_JWKS_URL, "CP_JWKS_URL")));

  constructor() {
    if (new URL(this.resource).pathname !== "/mcp") throw new Error("CP_PUBLIC_URL must end in /mcp");
  }

  async verify(token: string): Promise<Principal> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: this.resource,
      algorithms: ["RS256", "ES256"],
      requiredClaims: ["sub", "exp", "iat", "scope"],
    });
    if (!payload.sub?.trim() || typeof payload.scope !== "string") throw new Error("Invalid claims");
    const permissions = new Set(payload.scope.split(" "));
    if (!["mcp:read", "mcp:write", "mcp:publish"].some(scope => permissions.has(scope))) {
      throw new Error("No MCP permissions");
    }
    return { owner: ownerForSubject(payload.sub), permissions };
  }
}
