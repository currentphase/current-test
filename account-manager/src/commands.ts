import { capabilities, platforms, type Platform } from "@current-phase/social-connectors";
import { AccountError } from "./contracts.js";
import type { AccountManager } from "./manager.js";

const usage = [
  "list",
  ...platforms.map(platform => ["connect", platform, capabilities[platform].target].filter(Boolean).join(" ")),
  "reconnect ACCOUNT_ID [TARGET]",
  "disconnect ACCOUNT_ID",
].join("\n");

export async function runAccountCommand(
  manager: AccountManager,
  owner: string,
  args: readonly string[],
  readCredential: () => Promise<string>,
): Promise<string> {
  const [action, value, target, extra] = args;
  if (action === "list" && args.length === 1) {
    return JSON.stringify(manager.list(owner), null, 2);
  }
  if (action === "disconnect" && value && args.length === 2) {
    manager.disconnect(owner, value);
    return "Account disconnected";
  }
  if (action === "connect" && value && !extra && platforms.some(platform => platform === value)) {
    const account = await manager.connect(owner, value as Platform, target ?? "", await readCredential());
    return JSON.stringify(account, null, 2);
  }
  if (action === "reconnect" && value && !extra) {
    const account = await manager.reconnect(owner, value, target ?? "", await readCredential());
    return JSON.stringify(account, null, 2);
  }
  throw new AccountError("USAGE", usage);
}
