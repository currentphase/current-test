import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { TokenVerifier } from "./auth.js";
import { openRuntime } from "./runtime.js";

const verifier = new TokenVerifier();
process.umask(0o077);
const runtime = openRuntime();
const app = express();
app.disable("x-powered-by");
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
const listener = app.listen(port, "127.0.0.1", () => {
  const address = listener.address();
  if (address && typeof address !== "string") console.log(address.port);
});
function stop() {
  listener.close(() => runtime.close());
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
