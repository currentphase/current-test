# Set up your MCP client

[Back to Quickstart](../README.md#quickstart)

## Client compatibility

| Client | Connection | Interactive widgets |
| --- | --- | --- |
| [ChatGPT Plugins](https://developers.openai.com/plugins/deploy/connect-chatgpt) | HTTPS with Streamable HTTP and OAuth | Supported on ChatGPT surfaces that render MCP Apps |
| [Claude web](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | HTTPS with Streamable HTTP and OAuth | Supported for interactive connectors when enabled |
| [Codex CLI and IDE](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) | Streamable HTTP with OAuth | Use the text workflow. Widget rendering is not required |

For remote clients, deploy the [authenticated HTTPS endpoint](./self-hosting.md). Connect social accounts on the server under the same OAuth subject you use to sign in.

## ChatGPT

**If you see Plugins:** open **Plugins → + → Add custom MCP server**. Under **Connection**, paste your Current Phase HTTPS MCP URL (for example, `https://mcp.example.com/mcp`). Configure OAuth, select **Create as a plugin** and sign in. The **+** and creation options depend on your account and workspace permissions. [Set up the HTTPS endpoint](./self-hosting.md) · [OpenAI's Plugins instructions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

## Claude

Open Connectors and add a [remote connector](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp). Paste the HTTPS address ending in `/mcp`, sign in and enable Current Phase in your chat.

## Codex

On your computer replace YOUR_HOST with the VPS hostname, then start a new session after signing in.

```bash
codex mcp add current-phase --url https://YOUR_HOST/mcp
codex mcp login current-phase
```

## Docker Compose

Follow the [VPS Quickstart](../README.md#quickstart). The Compose file in the source checkout is for development with local stdio. The [deployment repository](https://github.com/currentphase/currentphase-docker-compose) provides the HTTPS server and worker.

## Try the widget examples

Use an MCP client with widget support and [connect your accounts](../mcp-server/README.md#connect-accounts). The examples use X, Bluesky and Telegram. The previews show the main parts of each widget. The dates and account names are illustrative.

1. **Draft posts.** Paste the update “Dark mode is live. Users can switch themes in Settings.” Ask your client to write a version for each platform. Use `open_post_composer` once per account with its `account_id` and `content.text`. Save each draft separately. The animation shows three composer views in sequence.
2. **Check posts.** Call `validate_publications` with a connected Ghost account and article content without a title. The check reports “Enter an article title.” Add the title and check again to see the same article pass. For saved drafts, pass their IDs as `post_ids`.
3. **Review the week.** After approving and scheduling posts, call `open_publication_calendar` with `from` and `until` set to the start of this week and the start of next week. Leave `account_id` empty to include all accounts. Select a day to see its posts.
4. **Review successful deliveries.** Call `open_publication_delivery` with `status` set to `published` and no account filter. The demo shows one result at a time for three accounts. It uses simulated provider responses. Your report shows the results recorded by your local worker.
