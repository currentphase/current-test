# Set up your MCP client

[Back to Quickstart](../README.md#quickstart)

## Client compatibility

| Client | Connection | Interactive widgets |
| --- | --- | --- |
| [ChatGPT Plugins](https://developers.openai.com/plugins/deploy/connect-chatgpt) | HTTPS with Streamable HTTP and OAuth | Supported on ChatGPT surfaces that render MCP Apps |
| [ChatGPT Desktop with local MCP settings](https://learn.chatgpt.com/docs/extend/mcp) | Local stdio when **MCP servers** appears in Settings | Depends on the client surface |
| [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers) | Local stdio on macOS and Windows | Supported by Claude Desktop hosts with MCP Apps |
| [Claude web](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) | HTTPS with Streamable HTTP and OAuth | Supported for interactive connectors when enabled |
| [Codex CLI and IDE](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) | Local stdio or Streamable HTTP | Use the text workflow. Widget rendering is not required |

For remote clients, deploy the [authenticated HTTPS endpoint](./self-hosting.md). Connect social accounts on the server under the same OAuth subject you use to sign in.

## ChatGPT

**If you see Plugins:** open **Plugins → + → Add custom MCP server**. Under **Connection**, paste your Current Phase HTTPS MCP URL (for example, `https://mcp.example.com/mcp`). Configure OAuth, select **Create as a plugin** and sign in. The **+** and creation options depend on your account and workspace permissions. [Set up the HTTPS endpoint](./self-hosting.md) · [OpenAI's Plugins instructions](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

**If you see MCP servers in ChatGPT Desktop Settings:** run `npm run client -- config` to print the command and arguments for your installation. Add a STDIO server with those details, save, then select **Restart**. [OpenAI's local desktop setup](https://learn.chatgpt.com/docs/extend/mcp)

## Claude

With Claude Desktop on macOS or Windows, run the command below and restart Claude Desktop. For Claude on the web, [connect a remote server](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) through the authenticated HTTPS endpoint.

```bash
npm run client -- claude
```

## Codex

With the Codex CLI on PATH, run the following command and start a new session. If your installation uses a command shim that the script cannot launch, use the [Codex MCP settings](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) with `npm run client -- config`.

```bash
npm run client -- codex
```

For a remote installation, add the HTTPS MCP URL to Codex and use the OAuth login for that connection. [Deploy the remote server](./self-hosting.md) · [Codex MCP settings](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

## Docker Compose

From the checkout, build the image, connect Bluesky and start the worker. Both containers use the same named data volume.

```bash
docker compose build mcp worker
docker compose run --rm mcp node mcp-server/dist/accounts.js connect
docker compose up -d worker
```

For a local stdio client, use `docker` as the command and `compose --project-directory /path/to/current-phase run --rm -T mcp` as its arguments. The absolute project path lets the client find Compose from any working directory. This profile starts no HTTP listener.

## Try the widget examples

Use an MCP client with widget support and [connect your accounts](../mcp-server/README.md#connect-accounts). The examples use X, Bluesky and Telegram. The previews show the main parts of each widget. The dates and account names are illustrative.

1. **Draft posts.** Paste the update “Dark mode is live. Users can switch themes in Settings.” Ask your client to write a version for each platform. Use `open_post_composer` once per account with its `account_id` and `content.text`. Save each draft separately. The animation shows three composer views in sequence.
2. **Check posts.** Call `validate_publications` with a connected Ghost account and article content without a title. The check reports “Enter an article title.” Add the title and check again to see the same article pass. For saved drafts, pass their IDs as `post_ids`.
3. **Review the week.** After approving and scheduling posts, call `open_publication_calendar` with `from` and `until` set to the start of this week and the start of next week. Leave `account_id` empty to include all accounts. Select a day to see its posts.
4. **Review successful deliveries.** Call `open_publication_delivery` with `status` set to `published` and no account filter. The demo shows one result at a time for three accounts. It uses simulated provider responses. Your report shows the results recorded by your local worker.
