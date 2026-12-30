import { builtin, localIdentity } from "./oauth/owner.js";
import { Writable } from "node:stream";
import { createInterface } from "node:readline/promises";
import { DeliveryError } from "@current-phase/social-connectors";
import { AccountError, runAccountCommand } from "@current-phase/account-manager";
import { openBackend } from "@current-phase/self-hosted-backend";
import { ownerForSubject } from "./auth.js";

async function prompt(question: string, hidden = false) {
  const output = hidden ? new Writable({ write(_chunk, _encoding, done) { done(); } }) : process.stderr;
  const lines = createInterface({ input: process.stdin, output, terminal: true });
  const abort = new AbortController();
  lines.on("SIGINT", () => abort.abort());
  lines.on("close", () => abort.abort());
  if (hidden) process.stderr.write(question);
  try {
    return await lines.question(hidden ? "" : question, { signal: abort.signal });
  } catch {
    throw new AccountError("INPUT", "Account connection cancelled");
  } finally {
    lines.close();
    if (hidden) process.stderr.write("\n");
  }
}

async function readCredential() {
  if (process.stdin.isTTY) {
    const value = (await prompt("Credential (hidden): ", true)).trim();
    if (value && value.length <= 8192) return value;
    throw new AccountError("INPUT", "Expected one credential");
  }
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  try {
    for await (const line of lines) {
      const value = line.trim();
      if (value && value.length <= 8192) return value;
      break;
    }
  } finally {
    lines.close();
  }
  throw new AccountError("INPUT", "Expected one credential on stdin");
}

async function main() {
  const subject = process.env.CP_OIDC_SUBJECT;
  if (!builtin() && process.env.CP_CONTAINER === "1" && !subject?.trim()) {
    throw new AccountError("INPUT", "Pass -e CP_OIDC_SUBJECT=YOUR_USER_ID to docker compose exec");
  }
  const owner = builtin() ? localIdentity().owner : subject ? ownerForSubject(subject) : "local";
  process.umask(0o077);
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "connect") {
    if (!process.stdin.isTTY) throw new AccountError("INPUT", "Specify a platform and target when piping a credential");
    console.error("Connect Bluesky. Create an app password at https://bsky.app/settings/app-passwords");
    const handle = (await prompt("Bluesky handle: ")).trim();
    if (!handle) throw new AccountError("INPUT", "Enter your Bluesky handle");
    args.push("bluesky", handle);
  }
  const runtime = openBackend();
  try {
    const output = await runAccountCommand(runtime.accountManager, owner, args, readCredential);
    console.log(output);
  } finally {
    runtime.close();
  }
}

main().catch(error => {
  if (error instanceof AccountError) console.error(error.message);
  else if (error instanceof DeliveryError) console.error(`Connection failed: ${error.code}`);
  else console.error("Account operation failed");
  process.exitCode = 1;
});
