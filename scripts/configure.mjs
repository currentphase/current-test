import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const quickstart = "https://github.com/currentphase/current-test#quickstart";
const serverGuide = "https://github.com/currentphase/current-test/blob/main/docs/self-hosting.md";

function choose(prompt, choices) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    terminal.once("close", () => resolve("0"));
    terminal.once("SIGINT", () => terminal.close());

    function ask() {
      terminal.question(prompt, answer => {
        const choice = answer.trim();
        if (choices.includes(choice)) {
          resolve(choice);
          terminal.close();
          return;
        }
        process.stdout.write("  Enter one of the numbers shown above.\n");
        ask();
      });
    }
    ask();
  });
}

function run(script, ...args) {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL(script, root)), ...args], {
    cwd: fileURLToPath(root),
    stdio: "inherit",
  });
  if (result.error) console.error(result.error.message);
  return result.status === 0;
}

async function setupLocal() {
  console.log("\n  Which assistant do you use?");
  console.log("  1  ChatGPT Desktop     Only if Settings shows MCP servers");
  console.log("  2  Claude Desktop      Add Current Phase to Claude");
  console.log("  3  Codex CLI           Add Current Phase to Codex");
  console.log("  4  ChatGPT Plugins     Connect using an HTTPS address");
  console.log("  0  Finish later\n");

  const choice = await choose("  Assistant [1/2/3/4/0] > ", ["1", "2", "3", "4", "0"]);
  if (choice === "0") return;
  if (choice === "4") {
    console.log("\n  Open Plugins > + > Add custom MCP server.");
    console.log("  Under Connection, enter your Current Phase HTTPS MCP URL.");
    console.log("  Choose OAuth, create the plugin and sign in.");
    console.log("  If + is missing, check your plan or ask your workspace admin.");
    console.log("\n  Need an HTTPS address first?");
    await setupRemote();
    return;
  }
  if (choice === "1") {
    console.log("\n  In ChatGPT Desktop, go to Settings > MCP servers.");
    console.log("  Add a STDIO server and use these settings, then restart the app.\n");
  }
  if (!run("scripts/client.mjs", { 1: "config", 2: "claude", 3: "codex" }[choice])) {
    console.error("\n  Fix the error above, then run npm run configure to try again.");
    return;
  }

  console.log("\n  Connect your first account");
  console.log("  1  Connect Bluesky now");
  console.log("  0  Finish later\n");
  const account = await choose("  Account [1/0] > ", ["1", "0"]);
  if (account === "0") {
    console.log("\n  When you have a Bluesky app password, run npm run connect.");
    return;
  }
  console.log("\n  Get a Bluesky app password at https://bsky.app/settings/app-passwords");
  if (!run("scripts/connect.mjs")) {
    console.log("\n  To try again, run npm run connect.");
    return;
  }
  console.log('\n  In your assistant, ask "Show my connected Current Phase accounts."');
  console.log('  Then try "Draft a Bluesky post about my new project."');
  console.log("  To send scheduled posts, run npm run worker in a separate terminal.");
}

async function setupRemote() {
  console.log("\n  Where is this terminal open?");
  console.log("  1  On my laptop or desktop");
  console.log("  2  On my Linux server or VPS");
  console.log("  0  Finish later\n");
  const choice = await choose("  Terminal [1/2/0] > ", ["1", "2", "0"]);
  if (choice === "1") {
    console.log("\n  Open a terminal on your server first.");
    console.log("  Replace the example user and address with your SSH details.\n");
    console.log("    ssh USER@SERVER_IP");
    console.log("\n  Once signed in, start with step 1 in the server guide.");
  } else if (choice === "2") {
    console.log("\n  Start by creating your server settings file.\n");
    console.log("    sudoedit /etc/current-phase.env");
    console.log("\n  Copy the settings from step 2 of the guide. Replace the example");
    console.log("  domain and sign-in provider URLs with yours.");
  } else {
    return;
  }
  console.log("  " + serverGuide);
}

async function configure() {
  if (!existsSync(new URL("mcp-server/dist/stdio.js", root))) {
    console.error("  Install Current Phase first with npm run setup.");
    process.exitCode = 1;
    return;
  }
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.env.CI) {
    console.log("  Open a terminal and run npm run configure to choose how to connect.");
    console.log("  " + quickstart);
    return;
  }
  console.log("\n  Where should Current Phase run?");
  console.log("  1  On this computer         Connect a local desktop assistant");
  console.log("  2  On a Linux server or VPS  Connect your assistant over HTTPS");
  console.log("  0  Finish later\n");

  const choice = await choose("  Choose [1/2/0] > ", ["1", "2", "0"]);
  if (choice === "1") await setupLocal();
  else if (choice === "2") await setupRemote();
  else console.log("\n  To continue later, run npm run configure.");
}

await configure();
