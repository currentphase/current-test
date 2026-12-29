import { spawnSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const name = "current-phase-community";
const server = fileURLToPath(new URL("../mcp-server/dist/stdio.js", import.meta.url));
const data = process.env.CP_DATA_DIR ? resolve(process.env.CP_DATA_DIR) : join(homedir(), ".current-phase-community");

function desktopConfigPath() {
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", "Claude", "claude_desktop_config.json");
  if (process.platform === "win32" && process.env.APPDATA) return join(process.env.APPDATA, "Claude", "claude_desktop_config.json");
  throw new Error("Claude Desktop setup is available on macOS and Windows. See the MCP server guide for manual setup.");
}

async function setupClaude() {
  const path = desktopConfigPath();
  const config = existsSync(path) ? JSON.parse(await readFile(path, "utf8")) : {};
  if (!config || typeof config !== "object" || Array.isArray(config)
    || (config.mcpServers !== undefined && (!config.mcpServers || typeof config.mcpServers !== "object" || Array.isArray(config.mcpServers)))) {
    throw new Error("Claude Desktop's configuration has an unexpected format.");
  }
  config.mcpServers ??= {};
  const previous = config.mcpServers[name];
  const entry = { command: process.execPath, args: [server], env: { CP_DATA_DIR: data } };
  if (previous) {
    if (previous.command === entry.command && JSON.stringify(previous.args) === JSON.stringify(entry.args)
      && previous.env?.CP_DATA_DIR === data) {
      console.log("Claude Desktop is already configured for this installation.");
      return;
    }
    throw new Error("Claude Desktop already has a current-phase-community server. Rename or remove that entry before switching installations.");
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify({ ...config, mcpServers: { ...config.mcpServers, [name]: entry } }, null, 2) + "\n", { mode: 0o600 });
  console.log("Restart Claude Desktop to load Current Phase.");
}

function setupCodex() {
  const result = spawnSync("codex", ["mcp", "add", name, "--env", "CP_DATA_DIR=" + data, "--", process.execPath, server],
    { stdio: "inherit" });
  if (result.error?.code === "ENOENT") throw new Error("Install the Codex CLI and ensure it is on PATH.");
  if (result.error || result.status !== 0) throw new Error("Codex could not add the MCP server.");
  console.log("Open a new Codex session to load Current Phase.");
}

try {
  const client = process.argv[2];
  if (!["claude", "codex", "config"].includes(client)) throw new Error("Usage: npm run client -- claude|codex|config");
  if (!existsSync(server)) throw new Error("Run npm run setup first.");
  if (client === "claude") await setupClaude();
  else if (client === "codex") setupCodex();
  else console.log(JSON.stringify({ command: process.execPath, args: [server], env: { CP_DATA_DIR: data } }, null, 2));
} catch (error) {
  console.error(error instanceof SyntaxError ? "Claude Desktop config is invalid JSON. Fix the file and try again." : error.message);
  process.exitCode = 1;
}
