# Current Phase Community Edition

[![Current Phase Community Edition · Self-hosted social publishing through MCP](./docs/community-card.png)](#quickstart)

Draft, review, schedule and publish text posts and Markdown articles across 12 platforms from an MCP client. Run Community Edition on your own machine with Node.js 24 and SQLite.

[Quickstart](#quickstart) · [Supported platforms](#supported-platforms) · [Community vs Cloud](#community-edition-vs-current-phase-cloud) · [Current Phase Cloud](https://currentphase.app/)

## What you can do

| | |
| --- | --- |
| **Compose and compare** | Edit a draft in [Post Composer](./post-composer/) and preview it across [all supported layouts](./multi-platform-preview/). |
| **Plan and publish** | Schedule a post, see it in the [Publishing Calendar](./publishing-calendar/) and track the outcome in the [Delivery Report](./delivery-report/). |
| **Check before sending** | Inspect destination availability, text limits, article titles and scheduling with [Quality Check](./quality-check/). |
| **Find saved work** | Search posts and drafts in the [Post Library](./post-library/) and browse imported images in the [Media Library](./media-library/). |
| **Run locally** | Keep drafts, account credentials and media in your [self-hosted backend](./self-hosted-backend/). A separate [worker](./publishing-engine/) sends due posts. |

## Supported platforms

| Content | Platforms |
| --- | --- |
| Text posts | Bluesky, Mastodon, Tumblr, X |
| Channel messages | Discord, Slack, Telegram |
| Markdown articles | Dev.to, Ghost, Hashnode, Medium, WordPress.com |

Use your own provider credentials. See the [connection requirements](./social-connectors/README.md#use-the-public-api) for each platform. Medium requires an existing legacy token. The standalone media library supports image import and preview. Publishing attachments and threads is outside this version's scope.

## Community Edition vs Current Phase Cloud

Community Edition gives you the core publishing workflow on your own infrastructure. The Cloud subscription adds managed connections, collaboration and automation. See [Cloud plans](https://currentphase.app/pricing) for subscription details.

| Area | Community Edition | Current Phase Cloud |
| --- | --- | --- |
| Hosting | Run it yourself with SQLite | Hosted workspace |
| Platform credentials | Bring your own keys, user tokens or webhooks | Managed connections |
| Drafts and scheduling | Post Composer, calendar and publication worker | Hosted publishing workflow |
| Previews and validation | Native previews, comparison and technical checks | Native previews and extended validation |
| Publication status | Delivery Report | Delivery Report and managed reliability |

### Cloud subscription features

| Feature | Community Edition | Current Phase Cloud |
| --- | :---: | --- |
| Managed OAuth infrastructure | — | Hosted authorization and account connection flows |
| Bulk Operations | — | Work with multiple posts in one action |
| Brand Profile | — | Save brand voice and preferences |
| Brand Intelligence | — | Use brand context across content workflows |
| Multi-brand Management | — | Manage separate brands in one workspace |
| Semantic Search | — | Find content by meaning |
| Smart Content Planning | — | Get suggestions for your publishing calendar |
| Content Repurposing | — | Adapt existing material for other formats and channels |
| Advanced Quality Check | — | Review beyond technical publication limits |
| Version History | — | Review previous revisions |
| Reliability Engine | — | Managed delivery reliability and recovery |
| Proactive Monitoring | — | Monitor issues that can interrupt publishing |
| Advanced Analytics | — | Review performance and engagement |
| Automation Engine | — | Run configured publishing workflows |
| Autopilot | — | Automate routine publishing tasks |
| Team Management | — | Manage workspace members and access |
| Billing | — | Manage subscriptions and invoices |
| Production infrastructure | — | Managed hosting and operations |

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

Connect a destination through the [Account Manager CLI](./mcp-server/README.md#connect-accounts) and ask your client to open Post Composer. An MCP Apps host renders the interactive widgets. [See the server guide for HTTP setup and tool reference.](./mcp-server/README.md)

## Development

Run `npm test` in an individual package or `npm --prefix mcp-server test` for the integrated workflow. [GitHub Actions](./.github/workflows/check.yml) builds the packages and exercises the widgets in Chromium.

## License

A distribution license has not yet been selected.
