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

### 1. Install Current Phase

You’ll need Git and Node.js 24 or later.

```bash
git clone https://github.com/currentphase/current-test.git current-phase
cd current-phase
npm run setup
```

### 2. Choose your AI assistant

[ChatGPT](#chatgpt)　[Claude](#claude)　[Codex](#codex)

<details id="chatgpt">
<summary>ChatGPT</summary>

**Desktop with local MCP:** run `npm run client -- config` to print the command and arguments for your installation. Add it as a STDIO server in **Settings → MCP servers**, then restart the app. Use a local session with MCP access.

**Web:** set up the [authenticated HTTPS endpoint](./mcp-server/README.md#http-with-an-external-identity-provider), then follow the [ChatGPT connection guide](https://developers.openai.com/plugins/deploy/connect-chatgpt). Connect your social account on the server for the same OAuth subject. Availability depends on your plan and workspace permissions.

</details>

<details id="claude">
<summary>Claude</summary>

With Claude Desktop on macOS or Windows, run the command below and restart Claude Desktop. For Claude on the web, [connect a remote server](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) through the authenticated HTTPS endpoint.

```bash
npm run client -- claude
```

</details>

<details id="codex">
<summary>Codex</summary>

With the Codex CLI on PATH, run the following command and start a new session. If your installation uses a command shim that the script cannot launch, use the [Codex MCP settings](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) with `npm run client -- config`.

```bash
npm run client -- codex
```

</details>

### 3. Connect your first account

```bash
npm run connect
```

Enter your Bluesky handle and an [app password](https://bsky.app/settings/app-passwords). The command hides the credential as you type. If you’re connecting through HTTPS, run it on the server with `CP_OIDC_SUBJECT` set to your OAuth subject. See [account setup](./mcp-server/README.md#connect-accounts) for other platforms.

### 4. Try your first prompt

> Draft a Bluesky post announcing my new project.

Current Phase opens a draft for you to review. In a text-only client, ask to see the draft in chat. You can save the draft without starting the worker. To schedule or publish after review, keep `npm run worker` running in a separate terminal.

<img src="./docs/readme/first-draft.png" width="560" alt="Example Bluesky draft open in Current Phase Post Composer, with Save draft, Schedule and Publish controls">

### Client compatibility

| Client | Connection | Interactive widgets |
| --- | --- | --- |
| [ChatGPT with custom apps](https://developers.openai.com/plugins/deploy/connect-chatgpt) | HTTPS with Streamable HTTP and OAuth. Desktop sessions with local MCP can also use stdio | Supported on ChatGPT surfaces that render MCP Apps. Local tool access alone does not guarantee widget rendering |
| [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers) | Local stdio on macOS and Windows | Supported by Claude Desktop hosts with MCP Apps |
| [Claude web](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | HTTPS with Streamable HTTP and OAuth | Supported for interactive connectors when enabled |
| [Codex CLI and IDE](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) | Local stdio or Streamable HTTP | Use the text workflow. Widget rendering is not required |

<details>
<summary>Use Docker Compose</summary>

From the checkout, build the image, connect Bluesky and start the worker. Both containers use the same named data volume.

```bash
docker compose build mcp worker
docker compose run --rm mcp node mcp-server/dist/accounts.js connect
docker compose up -d worker
```

For a local stdio client, use `docker` as the command and `compose --project-directory /path/to/current-phase run --rm -T mcp` as its arguments. The absolute project path lets the client find Compose from any working directory. This profile starts no HTTP listener.

</details>

<details>
<summary>Try these examples in Community Edition</summary>

Use an MCP client with widget support and [connect your accounts](./mcp-server/README.md#connect-accounts). The examples use X, Bluesky and Telegram. The previews show the main parts of each widget. The dates and account names are illustrative.

1. **Draft posts.** Paste the update “Dark mode is live. Users can switch themes in Settings.” Ask your client to write a version for each platform. Use `open_post_composer` once per account with its `account_id` and `content.text`. Save each draft separately. The animation shows three composer views in sequence.
2. **Check posts.** Call `validate_publications` with a connected Ghost account and article content without a title. The check reports “Enter an article title.” Add the title and check again to see the same article pass. For saved drafts, pass their IDs as `post_ids`.
3. **Review the week.** After approving and scheduling posts, call `open_publication_calendar` with `from` and `until` set to the start of this week and the start of next week. Leave `account_id` empty to include all accounts. Select a day to see its posts.
4. **Review successful deliveries.** Call `open_publication_delivery` with `status` set to `published` and no account filter. The demo shows one result at a time for three accounts. It uses simulated provider responses. Your report shows the results recorded by your local worker.

</details>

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
