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

Plan weeks of content and adapt posts for each platform directly from your chat

> Turn my latest product update into a week of content. Adapt it for each platform, check everything and schedule it for my approval

<img src="./docs/readme/cloud-week.png" width="660" alt="Current Phase Cloud calendar showing seven drafts for the week, including X, Bluesky and Telegram, with an Approve week button">

Example week in the Cloud calendar. Seven drafts for X, Bluesky and Telegram are ready to review with **Approve week**

**Available in Current Phase Cloud**

**Schedule your posts. Close your laptop. We'll handle the rest**

[12 integrations are ready to connect](https://currentphase.app/pricing#pricing-faq-title). With managed connections, you can sign in without setting up a developer app. Some platforms ask for a provider credential instead. Availability depends on your account type and platform permissions.

**[Try free for 3 days ↗](https://currentphase.app/auth/register)**　[Compare editions](#choose-your-edition)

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

**1. Install Current Phase** · Git and Node.js 24+

```bash
git clone https://github.com/currentphase/current-test.git current-phase
cd current-phase
npm run setup
```

**2. Choose your AI assistant**

<p>
  <a href="./docs/client-setup.md#chatgpt"><img src="./docs/readme/chatgpt.png" width="18" height="18" alt=""> <strong>ChatGPT</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/client-setup.md#claude"><img src="./docs/readme/claude.png" width="18" height="18" alt=""> <strong>Claude</strong></a>
  &nbsp;·&nbsp;
  <a href="./docs/client-setup.md#codex"><img src="./docs/readme/codex.png" width="18" height="18" alt=""> <strong>Codex</strong></a>
</p>

**3. Connect your first account**

```bash
npm run connect
```

For Bluesky, enter your handle and a [Bluesky app password](https://bsky.app/settings/app-passwords). For another platform, pass its name and target when required. [See the account setup guide](./mcp-server/README.md#connect-accounts)

**4. Ask for your first draft**

> Draft a Bluesky post announcing my new project

Current Phase opens a draft for review. In a text-only client, ask to see it in chat.

<img src="./docs/readme/first-draft.png" width="380" alt="The first Bluesky draft in Current Phase Post Composer">

**5. Schedule your first post**

Start the worker in a separate terminal and leave it running.

```bash
npm run worker
```

In Post Composer, choose **Schedule**, set a future date and time, then click **Confirm**. In a text-only client, ask it to save the draft and propose tomorrow at 10 AM in your timezone. Confirm the draft and time before scheduling.

Your post appears as **Scheduled** in the Publishing Calendar. The worker sends it when it’s due

[Client compatibility](./docs/client-setup.md#client-compatibility) · [Docker Compose](./docs/client-setup.md#docker-compose) · [Try the widget examples](./docs/client-setup.md#try-the-widget-examples)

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

Your social account credentials are encrypted in your local SQLite database. By default, the database and its encryption key are in `~/.current-phase-community`. Anyone with both files can decrypt the credentials. [Storage and backups](./mcp-server/README.md#data-and-development)

</details>

<details>
<summary><strong>Does Current Phase have access to my posts?</strong></summary>

Community Edition stores your drafts and publishing history on your server and does not sync them to Current Phase Cloud. Your connected MCP client can read the posts you give it access to. When you publish, the worker sends the post to the destination platform.

</details>

<details>
<summary><strong>What happens if my computer goes offline?</strong></summary>

If it hosts your worker and shuts down or sleeps, queued posts stay in SQLite. Posts that are due can go out when the worker restarts and has internet access. If a connection drops during delivery, check the Delivery Report before retrying.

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
