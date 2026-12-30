# Connect ChatGPT to your own server

This option is for one owner with shell access to the VPS. All paired assistants use the same accounts. Keep external OIDC for separate users.

## Start a fresh installation

On a Linux VPS with Git, Docker and Compose, run these commands once. The original RC1 download lacks the pairing command.

```sh
git clone https://github.com/currentphase/current-test.git current-phase &&
docker build -t currentphase-ce:owner ./current-phase &&
git clone https://github.com/currentphase/currentphase-docker-compose.git &&
cd currentphase-docker-compose
```

Run the remaining commands in the `currentphase-docker-compose` directory.

For a new deployment, create `compose.override.yaml` alongside the deployment Compose file.

```yaml
services:
  mcp:
    image: currentphase-ce:owner
  worker:
    image: currentphase-ce:owner
```

Create `currentphase.env` with these two lines. Replace only the hostname.

```dotenv
CP_DOMAIN=mcp.example.com
CP_AUTH_MODE=builtin
```

Point DNS at your VPS. If you already run an HTTPS proxy, keep that proxy, route the whole hostname to MCP port 3080 on a private network and start only `mcp worker`. On a fresh VPS with ports 80 and 443 free, run the following.

```sh
chmod 600 currentphase.env
docker compose up -d --wait
docker compose ps
```

## Pair an assistant

1. In ChatGPT, add a custom MCP server. Enter your HTTPS address ending in `/mcp`, choose OAuth and leave client registration on automatic.
2. Start the connection. Check the hostname and permissions on the approval page.
3. In the deployment directory on your VPS, run the following command.

   ```sh
   docker compose exec mcp node mcp-server/dist/pair.js
   ```

4. Paste the last line only into the approval page on your domain. Select **Allow access**. The code works once for five minutes. Generating another replaces it.
5. Check saved accounts with `docker compose exec mcp node mcp-server/dist/accounts.js list`. To add a destination, replace `PLATFORM` and `TARGET` with the [provider details](providers.md). Omit the target if the provider needs none. Enter the credential at the hidden prompt. Built-in mode needs no user ID.

   ```sh
   docker compose exec mcp node mcp-server/dist/accounts.js connect PLATFORM TARGET
   ```

6. In a new chat, select the plugin and ask it to list connected accounts without publishing.

To disconnect all assistants and invalidate pending codes, append `revoke-all` to the pairing command. After 30 days, pair again.

## Existing installations

Back up the SQLite database, credentials key and configuration first. Switching modes alone creates a separate storage identity. To preserve one verified owner's data, an operator must place that account's exact existing SQLite owner value (a JSON array containing issuer and subject) in `/data/owner.json` before starting built-in mode. Restrict it to the container user with mode 0600. Keep it with the data volume and remove external issuer and JWKS settings from the new configuration. Reconnect each assistant. Treat the whole volume, including OAuth registrations, as private.
