import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const packages = [
  ["social-connectors", "Social connectors"],
  ["account-manager", "Account manager"],
  ["native-preview", "Native preview"],
  ["multi-platform-preview", "Multi-platform preview"],
  ["quality-check", "Quality checks"],
  ["post-composer", "Post composer"],
  ["publishing-calendar", "Publishing calendar"],
  ["post-library", "Post library"],
  ["media-library", "Media library"],
  ["delivery-report", "Delivery reports"],
  ["publishing-engine", "Publishing engine"],
  ["self-hosted-backend", "Local backend"],
  ["mcp-server", "MCP server"],
];
const steps = [
  ...packages.map(([name, label]) => ({ label, args: ["--prefix", name, "ci"] })),
  { label: "Build server and widgets", args: ["--prefix", "mcp-server", "run", "build"] },
];

const interactive = process.stdout.isTTY && process.env.TERM !== "dumb" && !process.env.CI;
const columns = process.stdout.columns || 80;
const color = interactive && !("NO_COLOR" in process.env) && process.env.FORCE_COLOR !== "0";
const style = (code, text) => color ? `\x1b[${code}m${text}\x1b[0m` : text;
const accent = text => style("1;96", text);
const muted = text => style("2", text);
const started = Date.now();

function gradient(text) {
  const start = [42, 143, 240];
  const end = [27, 198, 255];
  return Array.from(text, (character, index) => {
    const position = index / Math.max(text.length - 1, 1);
    const rgb = start.map((value, channel) => Math.round(value + (end[channel] - value) * position));
    return style(`38;2;${rgb.join(";")}`, character);
  }).join("");
}

function header() {
  const width = 56;
  const rows = [
    ["   ▄██▄          ▄██▄", ""],
    ["  ██████▄▄████▄▄██████", ""],
    ["  ████████████████████", "CURRENT PHASE", "title"],
    [" ▄████████████████████▄", "─────────────", "gradient"],
    [" ███▀▀▀██████████▀▀▀███", "Community Edition", "gradient"],
    ["██████▄  ▀████▀  ▄██████", ""],
    ["████████▄ ████ ▄████████", "Social media management"],
    [" ▀███████▌████▐███████▀", "for the rest of us"],
    ["  ▀██████████████████▀", ""],
    ["    ▀▀████████████▀▀", "↗ currentphase.app", "gradient"],
    ["        ▀▀▀▀▀▀▀▀", ""],
  ];
  console.log();
  if (columns >= width + 2 && process.stdout.isTTY && process.env.TERM !== "dumb") {
    const empty = muted("│" + " ".repeat(width) + "│");
    const rule = "─ " + "─".repeat(width - 4) + " ─";
    console.log(muted("┌" + rule + "┐"));
    console.log(empty);
    for (const [mark, label, tone] of rows) {
      const art = style("1;97", mark.padEnd(30));
      const title = tone === "gradient" ? gradient(label) : tone === "title" ? style("1", label) : label;
      console.log(muted("│") + " " + art + title + " ".repeat(width - 31 - label.length) + muted("│"));
    }
    console.log(empty);
    console.log(muted("└" + rule + "┘"));
  } else {
    console.log(style("1", "  Current Phase") + "  " + gradient("Community Edition"));
  }
  console.log(`\n  ${muted("v" + version)}  |  Node.js ${process.versions.node}  |  ${packages.length} packages + 1 build\n`);
}

function progress(index, label) {
  const number = String(index + 1).padStart(2, "0");
  const count = `[${number}/${steps.length}]`;
  const start = Date.now();
  const elapsed = () => Math.floor((Date.now() - start) / 1000) + "s";
  const remaining = steps.length - index - 1;
  const detail = remaining ? `${remaining} more` : "final step";
  const prefix = `  ${accent(count)} `;
  if (!interactive || columns < 48) {
    console.log(`${prefix}${label}  ${muted(detail)}`);
    return () => {};
  }

  const width = 26;
  const bar = completed => columns >= 72
    ? `  ${style("94", (color ? "█" : "#").repeat(completed))}${muted("-".repeat(steps.length - completed))}`
    : "";
  const tick = () => {
    const frame = "|/-\\"[Math.floor((Date.now() - start) / 120) % 4];
    process.stdout.write(`\r\x1b[2K${prefix}${accent(frame)} ${label.padEnd(width)}${bar(index)}  ${muted(elapsed())}`);
  };
  tick();
  const timer = setInterval(tick, 120);
  return success => {
    clearInterval(timer);
    const status = success ? style("92", "+") : style("91", "!");
    console.log(`\r\x1b[2K${prefix}${status} ${label.padEnd(width)}${bar(index + Number(success))}  ${muted(elapsed())}`);
  };
}

async function npm(args) {
  const cli = process.env.npm_execpath;
  const child = spawn(cli ? process.execPath : "npm", cli ? [cli, ...args] : args, {
    cwd: root,
    shell: !cli && process.platform === "win32",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, npm_config_color: "false", npm_config_progress: "false" },
  });
  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", chunk => { output += chunk; });
  }
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("close", code => resolve({ code: code ?? 1, output }));
  });
}

function nextSteps() {
  console.log(`\n  ${style("1;92", "Installation complete")}  ${muted(Math.round((Date.now() - started) / 1000) + "s")}`);
  console.log("\n  Choose how to use Current Phase.");
  console.log(`\n  ${accent("A  Use it on this computer")}\n`);
  console.log(`  ${accent("1  Choose your assistant")}\n`);
  for (const [client, option] of [["Claude Desktop", "claude"], ["Codex CLI", "codex"], ["ChatGPT Desktop", "config"]]) {
    const command = style("1", `npm run client -- ${option}`);
    const label = columns >= 50 ? client.padEnd(18) : client + "\n     ";
    console.log(`     ${label}${command}`);
  }
  console.log("     In ChatGPT, open Settings > MCP servers.");
  console.log("     Add a STDIO server with the printed settings.");
  console.log("     Restart your app or open a new Codex session.");
  console.log(`\n  ${accent("2  Connect Bluesky")}\n`);
  console.log(`     ${style("1", "npm run connect")}`);
  console.log("     Enter your handle and a Bluesky app password.");
  console.log("     https://bsky.app/settings/app-passwords");
  console.log(`\n  ${accent("3  Try your first prompt")}\n`);
  console.log('     "Draft a Bluesky post about my new project"');
  console.log(`\n  ${accent("4  Schedule a post")}\n`);
  console.log(`     ${style("1", "npm run worker")}`);
  console.log("     Keep this running in a separate terminal.");
  console.log("     Review your draft, choose a time and confirm.");
  console.log(`\n  ${accent("B  Host it on your own Linux server or a VPS")}\n`);
  console.log("     If you installed on your laptop, connect to the server");
  console.log("     over SSH and run the installation there.");
  console.log("     Set up HTTPS and sign-in on the server, then paste");
  console.log("     its MCP address into your assistant.");
  console.log("     README.md > Quickstart > Install on a server");
  console.log(`\n  ${muted("Client setup     docs/client-setup.md")}`);
  console.log(`  ${muted("Other platforms  social-connectors/README.md")}\n`);
}

async function setup() {
  header();
  if (Number(process.versions.node.split(".")[0]) < 24) {
    console.error("  Install Node.js 24 or later, then run npm run setup again.");
    return 1;
  }
  const warnings = new Set();
  for (const [index, step] of steps.entries()) {
    const finish = progress(index, step.label);
    let result;
    try {
      result = await npm(step.args);
    } catch (error) {
      result = { code: 1, output: error.message };
    }
    finish(result.code === 0);
    if (result.code !== 0) {
      console.error(`\n  Setup stopped at ${step.label} (step ${index + 1}/${steps.length}).`);
      console.error(`  Command  npm ${step.args.join(" ")}\n`);
      console.error(result.output.trim());
      console.error("\n  Resolve the error above, then run npm run setup again.");
      return result.code;
    }
    for (const line of result.output.split(/\r?\n/)) {
      const deprecated = line.match(/^npm warn deprecated (\S+):/);
      const blocked = line.match(/^npm warn install-scripts\s+(\S+@\S+) \((\w+):/);
      if (deprecated) warnings.add(`Deprecated dependency  ${deprecated[1]}`);
      if (blocked) warnings.add(`Blocked ${blocked[2]} script  ${blocked[1]}`);
      if (/^[1-9]\d* vulnerabilit/.test(line)) warnings.add(`${step.label}  ${line}`);
    }
  }
  if (warnings.size) {
    console.log(`\n  ${style("33", "npm notices")}`);
    for (const warning of warnings) console.log("  " + warning);
  }
  nextSteps();
  return 0;
}

process.exitCode = await setup();
