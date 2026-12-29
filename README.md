<p align="center">
  <a href="https://currentphase.app/">
    <picture>
      <source media="(max-width: 600px)" srcset="./docs/readme/hero-mobile.png">
      <img src="./docs/readme/hero.png" width="880" alt="Current Phase Community Edition · Post straight to your social accounts. Connect ChatGPT, Claude or Codex via MCP.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="#quickstart"><img src="./docs/readme/self-host.png" width="156" alt="Self-host setup"></a>
  &nbsp;
  <a href="./mcp-server/README.md"><img src="./docs/readme/mcp-docs.png" width="156" alt="MCP docs"></a>
</p>

<p align="center">
  Draft, preview, schedule and publish to <a href="./social-connectors/README.md">12 platforms</a> from your chat
</p>

<p align="center">
  <a href="https://currentphase.app/">Current Phase Cloud</a> ·
  <a href="https://currentphase.app/pricing">Pricing</a> ·
  <a href="#current-phase-cloud-vs-community-edition">Compare editions</a> ·
  <a href="https://github.com/currentphase/current-test/actions/workflows/check.yml">Checks</a>
</p>

## See what you can do

<table>
  <tr>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/composer.png">
        <img src="./docs/readme/composer.webp" width="432" alt="Draft a Bluesky post for a spring launch in Post Composer">
      </picture>
    </td>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/calendar.png">
        <img src="./docs/readme/calendar.webp" width="432" alt="View three scheduled posts in the weekly Publishing Calendar">
      </picture>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/quality.png">
        <img src="./docs/readme/quality.webp" width="432" alt="Check Bluesky and Ghost drafts for technical issues">
      </picture>
    </td>
    <td width="50%" align="center">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="./docs/readme/delivery.png">
        <img src="./docs/readme/delivery.webp" width="432" alt="Confirm that a Telegram post was published">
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

See the [platform credential requirements](./social-connectors/README.md#use-the-public-api). Medium requires an existing legacy token. The media library supports importing and previewing images. The current publishing engine sends text posts and Markdown articles.

## Tech stack

- TypeScript and Node.js 24
- SQLite for posts, local accounts and delivery records
- Model Context Protocol over stdio or Streamable HTTP
- MCP Apps widgets in HTML, CSS and JavaScript
- A local publication worker for scheduled delivery

## Quickstart

Requires Git and Node.js 24 or later. Run these commands in a terminal.

```sh
git clone https://github.com/currentphase/current-test.git
cd current-test

for package in social-connectors account-manager native-preview multi-platform-preview \
  quality-check post-composer publishing-calendar post-library media-library \
  delivery-report publishing-engine self-hosted-backend mcp-server
do
  npm --prefix "$package" ci || exit 1
done

npm --prefix mcp-server run build
npm --prefix mcp-server run worker
```

Keep the worker running for scheduled posts. Add this server to an MCP client with stdio support and replace the path with the absolute path to your checkout.

```json
{
  "mcpServers": {
    "current-phase-community": {
      "command": "node",
      "args": ["/absolute/path/current-test/mcp-server/dist/stdio.js"]
    }
  }
}
```

Connect a destination through the [Account Manager CLI](./mcp-server/README.md#connect-accounts) and ask your client to open Post Composer. Choose the transport supported by your client. The interactive widgets require an MCP Apps host. [See the server guide for HTTP setup and tool reference.](./mcp-server/README.md)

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

Run `npm test` in an individual package or `npm --prefix mcp-server test` for the integrated workflow. [GitHub Actions](./.github/workflows/check.yml) builds the packages and exercises the widgets in Chromium.

## License

A distribution license has not yet been selected.
