# Build from source on a VPS with systemd

For Docker Compose, use the [Quickstart](../README.md#quickstart). This guide covers a source build.

Run Community Edition on a Linux server with systemd. The MCP client connects to your HTTPS URL, and the worker sends scheduled posts on the same server.

[Back to Quickstart](../README.md#quickstart)

## 1. Install on the server

Install Git, Node.js 24+ with npm, and Caddy. Point your MCP hostname at the server and allow inbound TCP ports 80 and 443 for Caddy. The Node process listens on loopback. [Caddy installation](https://caddyserver.com/docs/install) · [Automatic HTTPS](https://caddyserver.com/docs/automatic-https)

Run these commands over SSH as a user with sudo access.

```bash
sudo install -d -m 0755 -o "$(id -un)" /opt/current-phase
git clone https://github.com/currentphase/current-test.git /opt/current-phase
cd /opt/current-phase
npm run setup
command -v node
```

The service examples use `/usr/bin/node`. If your executable is elsewhere, substitute its absolute path in both the unit and the account command. Use a system-wide Node installation the service user can execute.

## 2. Configure OAuth and HTTPS

Current Phase verifies OAuth access tokens. Configure your identity provider to expose OAuth discovery and JWKS, accept your client's redirect URI and client registration method, and issue RS256 or ES256 **access tokens** with these claims.

| Claim | What to set |
| --- | --- |
| `iss` | Exact issuer URL from the identity provider |
| `aud` | Your full MCP resource URL, including `/mcp` |
| `sub` | Stable ID of the person signing in |
| `iat` and `exp` | Issue and expiry times |
| `scope` | Space-separated subset of `mcp:read mcp:write mcp:publish` |

Grant all three scopes to the owner who will draft and publish. Use the registration method supported by your client and provider. For ChatGPT, see the requirements for resource indicators, discovery and client registration. [ChatGPT authentication](https://developers.openai.com/plugins/build/auth)

Create `/etc/current-phase.env` with `sudoedit /etc/current-phase.env`. Replace the example URLs with your own. The JWKS URL comes from your issuer's discovery metadata.

```dotenv
CP_PUBLIC_URL=https://mcp.example.com/mcp
CP_OIDC_ISSUER=https://login.example.com
CP_JWKS_URL=https://login.example.com/.well-known/jwks.json
CP_PORT=3080
CP_DATA_DIR=/var/lib/current-phase
```

Add this site to `/etc/caddy/Caddyfile` using your actual hostname.

```caddyfile
mcp.example.com {
    @mcp path /mcp /.well-known/oauth-protected-resource/mcp /health
    reverse_proxy @mcp 127.0.0.1:3080
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl enable --now caddy
sudo systemctl reload caddy
```

## 3. Start the MCP server and worker

Create a dedicated service user once.

```bash
sudo useradd --system --home-dir /var/lib/current-phase --shell /usr/sbin/nologin current-phase
```

Write the following unit to `/etc/systemd/system/current-phase@.service` with `sudoedit`. The two instances run `http.js` and `worker.js` against the same SQLite directory.

```ini
[Unit]
Description=Current Phase Community Edition (%i)
Wants=network-online.target
After=network-online.target

[Service]
User=current-phase
WorkingDirectory=/opt/current-phase
EnvironmentFile=/etc/current-phase.env
StateDirectory=current-phase
StateDirectoryMode=0700
UMask=0077
ExecStart=/usr/bin/node /opt/current-phase/mcp-server/dist/%i.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now current-phase@http current-phase@worker
sudo systemctl status current-phase@http current-phase@worker --no-pager
curl -fsS https://mcp.example.com/health
curl -fsS https://mcp.example.com/.well-known/oauth-protected-resource/mcp
```

Expect `{"status":"ok"}` from the health endpoint. The metadata response should show your issuer and MCP URL. An unauthenticated POST to `/mcp` should return `401` with a `WWW-Authenticate` header. The health check verifies HTTPS and routing. Signing in through the client verifies OAuth.

```bash
sudo journalctl -u current-phase@http -u current-phase@worker -n 50 --no-pager
```

## Connect a social account

Find the exact `sub` your identity provider issues for your user on this MCP resource. The server uses the issuer and subject together to look up that user's accounts. Run the account CLI as the service user, with the same environment file and data directory as the server.

```bash
read -r -p 'OAuth subject: ' subject
sudo systemd-run --wait --pty --collect --uid=current-phase \
  --property=EnvironmentFile=/etc/current-phase.env \
  --setenv="CP_OIDC_SUBJECT=$subject" \
  /usr/bin/node /opt/current-phase/mcp-server/dist/accounts.js connect
```

Enter your Bluesky handle and app password when prompted. For another platform, append its name and target after `connect` as shown in the account guide. [Create a Bluesky app password](https://bsky.app/settings/app-passwords) · [Other platforms](../mcp-server/README.md#connect-accounts)

## Connect your assistant

In a client with remote MCP support, add `https://mcp.example.com/mcp` as a **Streamable HTTP** server. Complete OAuth sign-in using the same account whose subject you used above. Ask the assistant to list your connected social accounts before opening the composer. [ChatGPT, Claude and Codex setup](./client-setup.md#client-compatibility)

Schedule a post after reviewing it. The worker runs as a service and handles delivery when the post is due.
