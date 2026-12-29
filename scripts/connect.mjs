import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const accountCli = fileURLToPath(new URL("../mcp-server/dist/accounts.js", import.meta.url));
if (!existsSync(accountCli)) {
  console.error("Run npm run setup first.");
  process.exitCode = 1;
} else {
  const result = spawnSync(process.execPath, [accountCli, "connect", ...process.argv.slice(2)], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
