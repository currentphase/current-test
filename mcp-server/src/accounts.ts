import { createInterface } from "node:readline/promises";
import { DeliveryError } from "@current-phase/social-connectors";
import { AccountError, runAccountCommand } from "@current-phase/account-manager";
import { openBackend } from "@current-phase/self-hosted-backend";
import { ownerForSubject } from "./auth.js";

async function readCredential() {
  if (process.stdin.isTTY) {
    throw new AccountError("INPUT", "Pipe the credential through stdin using a password manager");
  }
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) {
    const value = line.trim();
    if (value && value.length <= 8192) return value;
    break;
  }
  throw new AccountError("INPUT", "Expected one credential on stdin");
}

async function main() {
  const subject = process.env.CP_OIDC_SUBJECT;
  const owner = subject ? ownerForSubject(subject) : "local";
  process.umask(0o077);
  const runtime = openBackend();
  try {
    const output = await runAccountCommand(runtime.accountManager, owner, process.argv.slice(2), readCredential);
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
