[← README](./README.md)　 **Quickstart**　 [Documentation](./mcp-server/README.md)

# Quickstart

Run Current Phase on a Linux VPS. The server stays online when you close your laptop.

> Configure sign-in with your own OAuth/OIDC provider. For the latest widgets, [build from source](#build-from-source) in step 3. The prebuilt RC1 image contains earlier widgets.

> **Release candidate 0.1.0-rc.1 · Linux amd64** · [Download the Docker image](https://github.com/currentphase/current-test/releases/tag/v0.1.0-rc.1)

## 1. Install Current Phase

You'll need Git, curl, Docker with Compose, a domain pointing to the VPS and an OAuth provider. Replace the two placeholders with the login and IP address from your VPS provider.

```bash
ssh USER@SERVER_IP
```

**On your VPS** — Wait for SSH to sign you in. Run the rest of the installation in that session. If you see `Connection closed` or your Mac prompt returns, reconnect before continuing.

**First installation only** — Download the Compose files on the server.

```sh
git clone https://github.com/currentphase/currentphase-docker-compose.git "$HOME/currentphase-docker-compose" &&
cd "$HOME/currentphase-docker-compose" &&
pwd
```

Save the path printed by `pwd`. After reconnecting, return to that folder with `cd "$HOME/currentphase-docker-compose"`. If you installed in `/opt/current-phase/deployment`, use `cd /opt/current-phase/deployment` instead. Keep using the same folder so Compose finds your existing data.

## 2. Configure your server

If you already filled in `currentphase.env` on this VPS, skip to step 3. If you uploaded it to the parent directory, run `cp -n ../currentphase.env . && chmod 600 currentphase.env` first.

For a new configuration, run these commands.

```bash
cp -n currentphase.env.example currentphase.env
chmod 600 currentphase.env
nano currentphase.env
```

Enter your hostname in `CP_DOMAIN`. Copy `issuer` and `jwks_uri` from your [OAuth provider](./docs/self-hosting.md#2-configure-oauth-and-https) into `CP_OIDC_ISSUER` and `CP_JWKS_URL`. Save with **Ctrl+O**, **Enter**, then **Ctrl+X**.

## 3. Start Current Phase

**Check your folder first**

```sh
pwd
ls compose.yaml currentphase.env
docker compose config --services
```

Expect **mcp**, **worker** and **caddy** in any order. This lists available services. They haven’t started yet. With an existing proxy override, only **mcp** and **worker** may appear.

If you see `no configuration file provided`, return to the folder from step 1 and repeat this check. If the file is missing, make sure you cloned the repository on the VPS.

Choose one image option, then continue to **Choose one startup option**.

### Build from source

From the Compose folder, run the following for a new installation. If you already have a `compose.override.yaml`, keep your settings and set the image for both `mcp` and `worker` to `currentphase-ce:local` after the build.

```sh
git clone --depth 1 https://github.com/currentphase/current-test.git ../current-phase-source &&
docker build -t currentphase-ce:local ../current-phase-source &&
if [ ! -e compose.override.yaml ]; then
  cat > compose.override.yaml <<'YAML'
services:
  mcp:
    image: currentphase-ce:local
  worker:
    image: currentphase-ce:local
YAML
else
  echo 'Keep your override file and update both images to currentphase-ce:local'
fi
```

### Download RC1

**Load the image once** — If Docker already printed `Loaded image: ghcr.io/currentphase/currentphase:0.1.0-rc.1` on this VPS, skip the download. Otherwise run this block on the VPS. Stop if the checksum fails.

```sh
base=https://github.com/currentphase/current-test/releases/download/v0.1.0-rc.1
curl -fsSLO "$base/currentphase-amd64.tar.gz" &&
echo "817841602dd6103dd38d196039094c09d41170f30aec2a3d379f4e09c4a904bc  currentphase-amd64.tar.gz" | sha256sum -c - &&
docker load -i currentphase-amd64.tar.gz
```

**Choose one startup option**

**A · New VPS with ports 80 and 443 free** — Start all three services, including Caddy for HTTPS.

```sh
docker compose up -d --wait
```

**B · Existing site with Caddy, Nginx or Traefik** — Keep your current proxy running. Start only the MCP server and publishing worker.

```sh
docker compose up -d --wait mcp worker
```

**Check both services** — Run this after either option.

```sh
docker compose ps
docker compose logs --tail 30 mcp worker
```

Look for **healthy** next to mcp and **Publishing worker started** in the logs.

For option B, [connect your existing proxy](https://github.com/currentphase/currentphase-docker-compose/blob/main/configuration.md#reverse-proxies) before testing the public address. Keep using `mcp worker` on startup until the bundled Caddy is disabled. The server can be healthy inside Docker while the public address is still unavailable.

Open the **/health** address printed in the logs. When you see `{"status":"ok"}`, copy the address ending in **/mcp** for your assistant.

## 4. Connect your AI assistant

Choose your assistant below. Add the HTTPS address ending in `/mcp` and sign in with OAuth.

<p>
  <a href="./docs/client-setup.md#chatgpt"><img src="./docs/readme/chatgpt.png" width="22" height="22" alt=""> <strong>ChatGPT</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/client-setup.md#claude"><img src="./docs/readme/claude.png" width="22" height="22" alt=""> <strong>Claude</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/client-setup.md#codex"><img src="./docs/readme/codex.png" width="22" height="22" alt=""> <strong>Codex</strong></a>
</p>

Ask **List my connected social accounts**. An empty list means the connection works and you haven’t added a social account yet.

## 5. Connect your social accounts

**Find your sign-in ID**

Use the same account you used to sign in to Current Phase in step 4. The server uses the `sub` (subject) in your MCP access token to match social accounts to your chat.

- **Keycloak with default user IDs** — In the admin console, select the realm used by Current Phase. Open **Users**, search for your email, open your account and copy **ID**.
- **Other providers or custom IDs** — Ask your sign-in administrator for the exact `sub` issued to your account for this MCP server. It can differ between clients.

**Enter your ID once per SSH session**

In the Compose folder on your VPS, run the two lines below. Paste only the ID when prompted and press Enter. Never paste an access token.

```sh
printf 'Your sign-in ID (sub) > '
IFS= read -r CP_OIDC_SUBJECT
```

**Choose a platform**

Click an icon and run its command in the same terminal. Enter your social account key, app password or webhook URL only at the hidden prompt. You can add more accounts later.

<p>
  <a href="./docs/providers.md#bluesky"><img src="./docs/readme/bluesky.png" width="36" height="36" alt="Bluesky" title="Bluesky"></a>
  <a href="./docs/providers.md#mastodon"><img src="./docs/readme/mastodon.png" width="36" height="36" alt="Mastodon" title="Mastodon"></a>
  <a href="./docs/providers.md#tumblr"><img src="./docs/readme/tumblr.png" width="36" height="36" alt="Tumblr" title="Tumblr"></a>
  <a href="./docs/providers.md#x"><img src="./docs/readme/x.png" width="36" height="36" alt="X" title="X"></a>
  <a href="./docs/providers.md#discord"><img src="./docs/readme/discord.png" width="36" height="36" alt="Discord" title="Discord"></a>
  <a href="./docs/providers.md#slack"><img src="./docs/readme/slack.png" width="36" height="36" alt="Slack" title="Slack"></a>
  <a href="./docs/providers.md#telegram"><img src="./docs/readme/telegram.png" width="36" height="36" alt="Telegram" title="Telegram"></a>
  <a href="./docs/providers.md#devto"><img src="./docs/readme/devdotto.png" width="36" height="36" alt="Dev.to" title="Dev.to"></a>
  <a href="./docs/providers.md#ghost"><img src="./docs/readme/ghost.png" width="36" height="36" alt="Ghost" title="Ghost"></a>
  <a href="./docs/providers.md#hashnode"><img src="./docs/readme/hashnode.png" width="36" height="36" alt="Hashnode" title="Hashnode"></a>
  <a href="./docs/providers.md#medium"><img src="./docs/readme/medium.png" width="36" height="36" alt="Medium" title="Medium"></a>
  <a href="./docs/providers.md#wordpresscom"><img src="./docs/readme/wordpress.png" width="36" height="36" alt="WordPress.com" title="WordPress.com"></a>
</p>

Back in chat, ask **List my connected social accounts**. If the account is missing, [check the sign-in ID and connection](./docs/providers.md#verify-your-account). Once it appears, try your first draft.

## 6. Draft and schedule your first post

> Show my connected accounts and draft a launch announcement for one of them. Let me review it before publishing

To schedule it, choose **Schedule** or ask for a time in chat. Check the date, time and time zone in the calendar, then select **Schedule post**. Use a client with interactive widgets to confirm a scheduled post.
