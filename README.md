<p>
  <a href="https://currentphase.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./docs/readme/wordmark-dark.png">
      <img src="./docs/readme/wordmark-light.png" width="357" alt="Current Phase Community Edition">
    </picture>
  </a>
</p>

## Manage your social media directly from ChatGPT, Claude & Codex.

Write a post in chat, see how it’ll look on each platform and choose when to publish. Send it now or schedule it for later. Current Phase works with 12 platforms.

Run Current Phase on your own server. Your drafts and publishing history stay there.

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

## Features

- Connect accounts for text posts, channel messages and Markdown articles
- Edit drafts in [Post Composer](./post-composer/) and compare layouts in [Multi-Platform Preview](./multi-platform-preview/)
- Schedule posts in the [Publishing Calendar](./publishing-calendar/) and inspect their status in the [Delivery Report](./delivery-report/)
- Validate destination availability, text limits, article titles and scheduling with [Quality Check](./quality-check/)
- Search saved drafts in the [Post Library](./post-library/) and browse imported images in the [Media Library](./media-library/)

See the [12 supported platforms and their credential requirements](./social-connectors/README.md#use-the-public-api). Medium requires an existing legacy token. The media library supports importing and previewing images. The current publishing engine sends text posts and Markdown articles.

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

**3. Connect Bluesky**

```bash
npm run connect
```

Enter your handle and a [Bluesky app password](https://bsky.app/settings/app-passwords).

**4. Ask for your first draft**

> Draft a Bluesky post announcing my new project.

Current Phase opens a draft for review. In a text-only client, ask to see it in chat.

<img src="./docs/readme/first-draft.png" width="380" alt="The first Bluesky draft in Current Phase Post Composer">

To schedule or publish, run `npm run worker` in a separate terminal.

[Client compatibility](./docs/client-setup.md#client-compatibility) · [Docker Compose](./docs/client-setup.md#docker-compose) · [Try the widget examples](./docs/client-setup.md#try-the-widget-examples)

## Tech stack

- TypeScript and Node.js 24
- SQLite for posts, local accounts and delivery records
- Model Context Protocol over stdio or Streamable HTTP
- MCP Apps widgets in HTML, CSS and JavaScript
- A local publication worker for scheduled delivery

## Current Phase Cloud vs Community Edition

[Current Phase Cloud](https://currentphase.app/) is the managed subscription. Community Edition runs the core publishing workflow on your own machine. See [Cloud plans](https://currentphase.app/pricing) for subscription details.

| Area | Current Phase Cloud | Community Edition (self-hosted) |
| --- | --- | --- |
| **Cost** | Subscription by plan | Run it on your own infrastructure |
| **Setup** | Sign in to the hosted workspace | Set up Node.js, SQLite and an MCP client |
| **Hosting and data** | Managed by Current Phase | Local database and media storage |
| **Social platform credentials** | Managed connections where available | Bring provider credentials, tokens or webhooks |
| **MCP** | Hosted MCP endpoint | Run your own MCP server with stdio or HTTP |
| **Drafts and scheduling** | Hosted publishing workflow | Post Composer, Publishing Calendar and a local worker |
| **Previews** | Native and multi-platform previews | Native and multi-platform previews |
| **Quality checks** | Technical and advanced checks | Technical checks |
| **Post and media libraries** | In the hosted workspace | Basic post and media libraries |
| **Publication status** | Delivery Report and managed reliability | Basic Delivery Report |
| **Managed OAuth infrastructure** | Hosted authorization and account connections | — |
| **Bulk Operations** | Work with multiple posts in one action | — |
| **Brand Profile** | Save brand voice and preferences | — |
| **Brand Intelligence** | Use brand context across content workflows | — |
| **Multi-brand Management** | Manage separate brands in one workspace | — |
| **Semantic Search** | Find content by meaning | — |
| **Smart Content Planning** | Get suggestions for your publishing calendar | — |
| **Content Repurposing** | Adapt existing material for other formats and channels | — |
| **Advanced Quality Check** | Review content beyond technical publication limits | — |
| **Version History** | Review previous revisions | — |
| **Reliability Engine** | Managed delivery reliability and recovery | — |
| **Proactive Monitoring** | Monitor issues that can interrupt publishing | — |
| **Advanced Analytics** | Review performance and engagement | — |
| **Automation Engine** | Run configured publishing workflows | — |
| **Autopilot** | Automate routine publishing tasks | — |
| **Team Management** | Manage workspace members and access | — |
| **Billing** | Manage subscriptions and invoices | — |
| **Production infrastructure** | Managed hosting and operations | — |

## Data and credentials

Community Edition stores drafts and delivery data in SQLite, encrypts stored platform credentials and keeps imported media on the self-hosted instance. The worker sends publication requests to the configured providers. See the [self-hosted backend](./self-hosted-backend/README.md) and [social connector guide](./social-connectors/README.md) for storage and credential setup.

## Development

Run `npm test` in an individual package or `npm --prefix mcp-server test` for the integrated workflow. [GitHub Actions](./.github/workflows/check.yml) builds the packages and exercises the widgets in Chromium. [View checks](https://github.com/currentphase/current-test/actions/workflows/check.yml).

## License

A distribution license has not yet been selected.
