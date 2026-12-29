import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const packages = [
  "social-connectors", "account-manager", "native-preview", "multi-platform-preview",
  "quality-check", "post-composer", "publishing-calendar", "post-library", "media-library",
  "delivery-report", "publishing-engine", "self-hosted-backend", "mcp-server",
];

function npm(args) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (Number(process.versions.node.split(".")[0]) < 24) {
  console.error("Current Phase requires Node.js 24 or later.");
  process.exitCode = 1;
} else {
  for (const name of packages) npm(["--prefix", name, "ci"]);
  npm(["--prefix", "mcp-server", "run", "build"]);
  console.log("Current Phase is ready. Set up your assistant, then run npm run connect.");
}
