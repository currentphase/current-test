import { existsSync } from "node:fs";
import { createInterface } from "node:readline";

const guide = "https://github.com/currentphase/current-test/blob/main/docs/self-hosting.md";

function onVps() {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    terminal.once("close", () => resolve(false));
    terminal.once("SIGINT", () => terminal.close());
    terminal.question("  Is this terminal already connected to your VPS over SSH? [y/N] ", answer => {
      resolve(answer.trim().toLowerCase() === "y");
      terminal.close();
    });
  });
}

async function configure() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.env.CI) {
    console.log("  Next, set up HTTPS and start the services on your VPS.");
    console.log("  " + guide + "#2-configure-oauth-and-https");
    return;
  }

  console.log("\n  Finish setting up your VPS\n");
  if (!(await onVps())) {
    console.log("\n  Open a terminal on your VPS using its SSH username and IP address.\n");
    console.log("    ssh USER@SERVER_IP");
    console.log("\n  Then start with step 1 in the VPS guide.");
    console.log("  " + guide);
    return;
  }

  if (!existsSync(new URL("../mcp-server/dist/http.js", import.meta.url))) {
    console.log("\n  Install Current Phase on this VPS first. Follow step 1:");
    console.log("  " + guide);
    return;
  }

  console.log("\n  Start by creating your server settings file.\n");
  console.log("    sudoedit /etc/current-phase.env");
  console.log("\n  Paste the settings from step 2 of the VPS guide, using your own");
  console.log("  domain and sign-in provider. Then follow step 3 to start both services.");
  console.log("  " + guide + "#2-configure-oauth-and-https");
  console.log("\n  Once your HTTPS address works, open ChatGPT > Plugins > + >");
  console.log("  Add custom MCP server. Paste the address into Server URL and choose OAuth.");
}

await configure();
