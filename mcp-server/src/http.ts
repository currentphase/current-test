import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { TokenVerifier } from "./auth.js";
import { openRuntime } from "./runtime.js";
import { reportStartup } from "./startup.js";

import { builtin } from "./oauth/owner.js";
import { OwnerOAuth } from "./oauth/provider.js";

const container = process.env.CP_CONTAINER === "1";
if (container) {
  const domain = process.env.CP_DOMAIN ?? "";
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
    throw new Error("Set CP_DOMAIN to your public hostname without https:// or /mcp");
  }
  process.env.CP_PUBLIC_URL = `https://${domain}/mcp`;
}
process.umask(0o077);
const verifier = builtin() ? new OwnerOAuth() : new TokenVerifier();
const runtime = openRuntime();
const app = express();
app.disable("x-powered-by");
if (verifier instanceof OwnerOAuth) verifier.mount(app);
const origin = new URL(verifier.resource).origin;
const metadataPath = "/.well-known/oauth-protected-resource/mcp";

app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});
app.get(metadataPath, (_request, response) => {
  response.json({
    resource: verifier.resource,
    authorization_servers: [verifier.issuer],
    scopes_supported: ["mcp:read", "mcp:write", "mcp:publish"],
    bearer_methods_supported: ["header"],
  });
});

app.post("/mcp", async (request, response) => {
  response.set("Cache-Control", "no-store");
  if (request.headers.origin && request.headers.origin !== origin) {
    response.sendStatus(403);
    return;
  }
  const token = request.headers.authorization?.match(/^Bearer ([^ ]+)$/i)?.[1];
  let principal;
  try {
    if (!token) throw new Error("Missing token");
    principal = await verifier.verify(token);
  } catch {
    response.set("WWW-Authenticate", `Bearer resource_metadata="${origin}${metadataPath}"`);
    response.sendStatus(401);
    return;
  }

  const server = runtime.server(principal);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  response.once("close", () => void server.close());
  try {
    await server.connect(transport);
    await transport.handleRequest(request, response);
  } catch {
    if (!response.headersSent) response.sendStatus(500);
    else response.end();
  }
});

app.all("/mcp", (_request, response) => {
  response.set("Allow", "POST").sendStatus(405);
});

const port = Number(process.env.CP_PORT ?? 3080);
const listener = app.listen(port, container ? "0.0.0.0" : "127.0.0.1", () => {
  if (container) {
    reportStartup(verifier.resource);
    if (verifier instanceof OwnerOAuth) {
      console.log("Choose OAuth in your assistant. When prompted, run on the server in your Compose directory:");
      console.log("docker compose exec mcp node mcp-server/dist/pair.js");
    }
    return;
  }
  const address = listener.address();
  if (address && typeof address !== "string") console.log(address.port);
});
function stop() {
  listener.close(() => {
    if (verifier instanceof OwnerOAuth) verifier.close();
    runtime.close();
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
