// Development build only. VPS deployments pull the compiled image.
import { execFileSync } from "node:child_process";

const packages = [
  "social-connectors",
  "account-manager",
  "native-preview",
  "multi-platform-preview",
  "quality-check",
  "post-composer",
  "publishing-calendar",
  "post-library",
  "media-library",
  "delivery-report",
  "publishing-engine",
  "self-hosted-backend",
  "mcp-server",
];

function npm(...args) {
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], { stdio: "inherit" });
}

for (const name of packages) npm("--prefix", name, "ci");
npm("--prefix", "mcp-server", "run", "build");
