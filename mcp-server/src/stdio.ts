import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { openRuntime } from "./runtime.js";

process.umask(0o077);
const runtime = openRuntime();
const server = runtime.server({
  owner: "local",
  permissions: new Set(["mcp:read", "mcp:write", "mcp:publish"]),
});
server.server.onclose = () => runtime.close();
await server.connect(new StdioServerTransport());
