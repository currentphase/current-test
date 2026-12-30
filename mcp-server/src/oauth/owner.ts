import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function builtin() {
  if (process.env.CP_CONTAINER !== "1" || process.env.CP_AUTH_MODE !== "builtin") return false;
  if (process.env.CP_OIDC_ISSUER || process.env.CP_JWKS_URL) {
    throw new Error("Choose built-in OAuth or external OIDC. Do not mix the two configurations.");
  }
  return true;
}

export function localIdentity() {
  const domain = process.env.CP_DOMAIN ?? "";
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
    throw new Error("Set CP_DOMAIN to your public hostname without https:// or /mcp");
  }
  const directory = process.env.CP_DATA_DIR;
  if (!directory) throw new Error("Missing CP_DATA_DIR");
  const file = join(directory, "owner.json");
  // An operator may explicitly retain one legacy storage namespace during migration.
  // Never infer ownership from the first account or from an HTTP request.
  let owner = "ce-owner";
  if (existsSync(file)) {
    const pair = JSON.parse(readFileSync(file, "utf8"));
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(v => typeof v === "string" && v.trim())) {
      throw new Error("Invalid owner.json");
    }
    owner = JSON.stringify(pair);
  }
  return { owner, directory, resource: `https://${domain}/mcp` };
}
