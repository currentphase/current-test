<p>
  <a href="https://currentphase.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/wordmark-dark.png">
      <img src="./docs/readme/wordmark-light.png" width="357" alt="Current Phase Community Edition">
    </picture>
  </a>
</p>

[![Checks](https://github.com/currentphase/current-test/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/currentphase/current-test/actions/workflows/check.yml)
[![Version: v0.1.0](https://img.shields.io/badge/version-v0.1.0-blue)](./package.json)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](./LICENSE)

## Manage your social media directly from ChatGPT, Claude & Codex

Create, preview, schedule and publish content across 12 platforms from a single conversation

Open-source MCP server. Self-hosted. Your data stays on your infrastructure

<p>
  <img src="./docs/readme/chatgpt.png" width="22" height="22" alt="ChatGPT" title="ChatGPT"> ChatGPT · <img src="./docs/readme/claude.png" width="22" height="22" alt="Claude" title="Claude"> Claude · <img src="./docs/readme/codex.png" width="22" height="22" alt="Codex" title="Codex"> Codex
</p>

<p>
  <img src="./docs/readme/bluesky.png" width="24" height="24" alt="Bluesky" title="Bluesky">
  <img src="./docs/readme/mastodon.png" width="24" height="24" alt="Mastodon" title="Mastodon">
  <img src="./docs/readme/tumblr.png" width="24" height="24" alt="Tumblr" title="Tumblr">
  <img src="./docs/readme/x.png" width="24" height="24" alt="X" title="X">
  <img src="./docs/readme/discord.png" width="24" height="24" alt="Discord" title="Discord">
  <img src="./docs/readme/slack.png" width="24" height="24" alt="Slack" title="Slack">
  <img src="./docs/readme/telegram.png" width="24" height="24" alt="Telegram" title="Telegram">
  <img src="./docs/readme/devdotto.png" width="24" height="24" alt="Dev.to" title="Dev.to">
  <img src="./docs/readme/ghost.png" width="24" height="24" alt="Ghost" title="Ghost">
  <img src="./docs/readme/hashnode.png" width="24" height="24" alt="Hashnode" title="Hashnode">
  <img src="./docs/readme/medium.png" width="24" height="24" alt="Medium" title="Medium">
  <img src="./docs/readme/wordpress.png" width="24" height="24" alt="WordPress.com" title="WordPress.com">
</p>

**[Quickstart](#quickstart)**　**[Try Cloud ↗](https://currentphase.app/auth/register)**　**[Documentation](./mcp-server/README.md)**

## See what you can do

<table>
  <tr>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/composer.png">
        <img src="./docs/readme/composer.webp" width="432" alt="Turn this product update into posts for X, Bluesky and Telegram">
      </picture>
    </td>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/calendar.png">
        <img src="./docs/readme/calendar.webp" width="432" alt="Show me what's scheduled across all my accounts this week">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/quality.png">
        <img src="./docs/readme/quality.webp" width="432" alt="Check my posts for publishing issues before they go live">
      </picture>
    </td>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/delivery.png">
        <img src="./docs/readme/delivery.webp" width="432" alt="Show me which posts were published successfully">
      </picture>
    </td>
  </tr>
</table>

If Current Phase is useful to you, [give the repo a star on GitHub ★](https://github.com/currentphase/current-test)

### Want to put your social media on autopilot?

Plan weeks of content, manage multiple brands and automate publishing directly from your chat

**Schedule your posts. Close your laptop. We'll handle the rest**

**[Try Cloud free for 3 days ↗](https://currentphase.app/auth/register)**　[Compare editions](#choose-your-edition)

[Free trial](https://currentphase.app/pricing) for eligible users · Connect one social account to start · No card required

## Features

- Connect accounts for text posts, channel messages and Markdown articles
- Edit drafts in [Post Composer](./post-composer/) and compare layouts in [Multi-Platform Preview](./multi-platform-preview/)
- Schedule posts in the [Publishing Calendar](./publishing-calendar/) and inspect their status in the [Delivery Report](./delivery-report/)
- Validate destination availability, text limits, article titles and scheduling with [Quality Check](./quality-check/)
- Search saved drafts in the [Post Library](./post-library/) and browse imported images in the [Media Library](./media-library/)

See the [12 supported platforms and their credential requirements](./social-connectors/README.md#use-the-public-api). Medium requires an existing legacy token. The media library supports importing and previewing images. The current publishing engine sends text posts and Markdown articles.

[Suggest a new integration →](https://github.com/currentphase/current-test/issues/new?template=new-integration.md)

## Quickstart

Run Current Phase on a Linux VPS. The server stays online when you close your laptop.

> Configure sign-in with your own OAuth/OIDC provider. For the latest widgets, [build from source](#build-from-source) in step 3. The prebuilt RC1 image contains earlier widgets.

> **Release candidate 0.1.0-rc.1 · Linux amd64** · [Download the Docker image](https://github.com/currentphase/current-test/releases/tag/v0.1.0-rc.1)

**1. Install Current Phase**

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

**2. Configure your server**

If you already filled in `currentphase.env` on this VPS, skip to step 3. If you uploaded it to the parent directory, run `cp -n ../currentphase.env . && chmod 600 currentphase.env` first.

For a new configuration, run these commands.

```bash
cp -n currentphase.env.example currentphase.env
chmod 600 currentphase.env
nano currentphase.env
```

Enter your hostname in `CP_DOMAIN`. Copy `issuer` and `jwks_uri` from your [OAuth provider](./docs/self-hosting.md#2-configure-oauth-and-https) into `CP_OIDC_ISSUER` and `CP_JWKS_URL`. Save with **Ctrl+O**, **Enter**, then **Ctrl+X**.

**3. Start Current Phase**

**Check your folder first**

```sh
pwd
ls compose.yaml currentphase.env
docker compose config --services
```

Expect **mcp**, **worker** and **caddy** in any order. This lists available services. They haven’t started yet. With an existing proxy override, only **mcp** and **worker** may appear.

If you see `no configuration file provided`, return to the folder from step 1 and repeat this check. If the file is missing, make sure you cloned the repository on the VPS.

Choose one image option, then continue to **Choose one startup option**.

#### Build from source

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

#### Download RC1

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

**4. Connect your AI assistant**

Choose your assistant below. Add the HTTPS address ending in `/mcp` and sign in with OAuth.

<p>
  <a href="./docs/client-setup.md#chatgpt"><img src="./docs/readme/chatgpt.png" width="22" height="22" alt=""> <strong>ChatGPT</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/client-setup.md#claude"><img src="./docs/readme/claude.png" width="22" height="22" alt=""> <strong>Claude</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/client-setup.md#codex"><img src="./docs/readme/codex.png" width="22" height="22" alt=""> <strong>Codex</strong></a>
</p>

Ask **List my connected social accounts**. An empty list means the connection works and you haven’t added a social account yet.

**5. Connect your social accounts**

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

> Show my connected accounts and draft a launch announcement for one of them. Let me review it before publishing

To schedule it, choose **Schedule** or ask for a time in chat. Check the date, time and time zone in the calendar, then select **Schedule post**. Use a client with interactive widgets to confirm a scheduled post.

## Tech stack

- TypeScript and Node.js 24
- SQLite for posts, local accounts and delivery records
- Model Context Protocol over stdio or Streamable HTTP
- MCP Apps widgets in HTML, CSS and JavaScript
- A local publication worker for scheduled delivery

## Choose your edition

| Feature | Community Edition | Current Phase Cloud |
| --- | --- | --- |
| Price | Free | [From $16.30/month](https://currentphase.app/pricing#cloud-plan) |
| Hosting | Self-hosted | Fully managed |
| Setup | Manual installation | Sign in and connect |
| Social integrations | ✓ | ✓ |
| Interactive MCP widgets | ✓ | ✓ |
| Post composer & previews | ✓ | ✓ |
| Publishing calendar | ✓ | ✓ |
| Scheduled publishing | Local worker | Fully managed |
| Post & media libraries | Basic | Advanced |
| Quality checks | Technical | Advanced |
| Delivery reports | Basic | Monitoring & recovery |
| Bulk scheduling & editing | — | ✓ |
| Brand voice & intelligence | — | ✓ |
| Multi-brand management | — | ✓ |
| Smart content planning | — | ✓ |
| Content repurposing | — | ✓ |
| Semantic search | — | ✓ |
| Version history | — | ✓ |
| Advanced analytics | — | ✓ |
| Automation & autopilot | — | ✓ |
| Team collaboration | — | ✓ |
| | **[Self-host →](#quickstart)** | **[Try Cloud ↗](https://currentphase.app/auth/register)** |

**[View full feature comparison →](./docs/feature-comparison.md)**

## Data and credentials

Community Edition stores drafts and delivery data in SQLite, encrypts stored platform credentials and keeps imported media on the self-hosted instance. The worker sends publication requests to the configured providers. See the [self-hosted backend](./self-hosted-backend/README.md) and [social connector guide](./social-connectors/README.md) for storage and credential setup.

### FAQ

<details>
<summary><strong>Where are my credentials stored?</strong></summary>

Your social account credentials are encrypted in your local SQLite database. Compose keeps the database and encryption key in the volume mounted at `/data`. Source installs default to `~/.current-phase-community`. Anyone with both files can decrypt the credentials. [Storage and backups](./mcp-server/README.md#data-and-development)

</details>

<details>
<summary><strong>Does Current Phase have access to my posts?</strong></summary>

Community Edition stores your drafts and publishing history on your server and does not sync them to Current Phase Cloud. Your connected MCP client can read the posts you give it access to. When you publish, the worker sends the post to the destination platform.

</details>

<details>
<summary><strong>What happens if my computer goes offline?</strong></summary>

Your laptop can go offline while the VPS runs. If the VPS stops, queued posts stay in SQLite. Posts that are due can go out when the worker restarts and has internet access. If a connection drops during delivery, check the Delivery Report before retrying.

</details>

<details>
<summary><strong>Can I use Community Edition without a Cloud account?</strong></summary>

Yes. You can run it on your own machine and connect supported social accounts with your own credentials. Your MCP client may require its own account.

</details>

<details>
<summary><strong>Can I migrate to Cloud later?</strong></summary>

Yes. You can sign up for [Current Phase Cloud](https://currentphase.app/auth/register) and reconnect your social accounts there. Community Edition does not transfer your local drafts, schedule or publishing history automatically.

</details>

<details>
<summary><strong>Is Current Phase Community Edition completely free?</strong></summary>

Yes. The [self-hosted Community Edition](./LICENSE) has no Current Phase subscription fee. Your hosting, AI client or social platform API may have its own costs.

</details>

<details>
<summary><strong>Can I publish images and videos?</strong></summary>

**Community Edition currently publishes text posts and Markdown articles only.** You can import and preview still images in the [Media Library](./media-library/README.md). Publishing image attachments or videos to social platforms is not supported in Community Edition.

</details>

<details>
<summary><strong>Which AI assistants support interactive widgets?</strong></summary>

Use ChatGPT or Claude on a surface that supports MCP Apps. Availability depends on how the client is connected and whether interactive apps are enabled. Codex CLI and IDE users can use the tools through text chat. [Check client compatibility and setup](./docs/client-setup.md#client-compatibility)

</details>

## Development

[Contributing](./CONTRIBUTING.md) · [Code of conduct](./CODE_OF_CONDUCT.md)

Run `npm test` in an individual package or `npm --prefix mcp-server test` for the integrated workflow. [GitHub Actions](./.github/workflows/check.yml) builds the packages and exercises the widgets in Chromium. [View checks](https://github.com/currentphase/current-test/actions/workflows/check.yml).

## License

Current Phase Community Edition is licensed under the [GNU Affero General Public License v3.0](./LICENSE) (AGPL-3.0-only).

This license covers the Community Edition source code in this repository. Third-party components retain their own licenses.
