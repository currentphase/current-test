# Current Phase Community Edition MCP Server

A self-hosted MCP server for drafting, scheduling and publishing text posts and articles on [12 platforms](../social-connectors/README.md). It runs on Node.js 24 with SQLite. The MCP client, publication worker and account CLI use the same local data directory.

## Run locally

For VPS hosting, see the [repository Quickstart](../README.md#quickstart). From the repository root, `npm run setup` installs the locked dependencies and builds the MCP server and its widgets. Run `npm run connect` to connect Bluesky.

For development, run `npm --prefix mcp-server test` from the repository root. The test suite exercises both transports with local fixtures and uses no live social accounts.

Point your MCP client at the absolute path to the built server. Use the same Node.js installation for the worker and the client.

```json
{
  "mcpServers": {
    "current-phase-community": {
      "command": "node",
      "args": ["/absolute/path/current-phase-community/mcp-server/dist/stdio.js"]
    }
  }
}
```

The stdio client acts as the local owner with all three MCP permissions. Start the publication worker in a separate terminal and keep it running for scheduled delivery.

```sh
npm run worker
```

The [Publishing Engine](../publishing-engine/README.md) checks for due posts every second when idle. Drafts and pending jobs survive restarts. A post submitted while the worker is offline waits for its next start.

## Connect accounts

Run `npm run connect` from the repository root to connect a Bluesky account interactively with hidden credential input. You can also pass a platform and target to the root command, for example `npm run connect -- telegram @example_channel`.

For automation, enter credentials through standard input. Run the following examples from the `mcp-server` directory. They use the 1Password CLI as a source. Substitute your own password manager or a private input stream. Use one credential per line and keep it out of the chat and command arguments.

```sh
op read 'op://Private/Bluesky/app-password' | node dist/accounts.js connect bluesky example.bsky.social
op read 'op://Private/Telegram/bot-token' | node dist/accounts.js connect telegram @example_channel
op read 'op://Private/Discord/webhook' | node dist/accounts.js connect discord
```

- Bluesky requires an app password and a Bluesky-hosted PDS. The connector checks the account DID before sending.
- Telegram requires a bot with permission to post in the channel. The CLI accepts a public channel handle or a numeric channel ID.
- Discord requires an incoming webhook for a regular channel. The connector disables automatic mentions and checks that the webhook still points to the original channel.

The [platform credential table](../social-connectors/README.md#use-the-public-api) lists the target and credential for all 12 integrations. The account command accepts `connect PLATFORM [TARGET]` with the credential on stdin.

Run `npm run accounts -- list` to see the account IDs. To disconnect, cancel outstanding jobs first and run `npm run accounts -- disconnect ACCOUNT_ID`. This removes the stored credential and keeps the publication history. Revoke the credential at the provider if you need to invalidate it there.

To replace a credential, pipe the new value to `node dist/accounts.js reconnect ACCOUNT_ID [TARGET]`. Use the same target format as during connection. The [Account Manager](../account-manager/README.md) checks the destination before saving and preserves the account ID for scheduled posts.

## MCP tools

| Permission | Tools |
| --- | --- |
| `mcp:read` | `open_current_phase_workspace`, `list_accounts`, `list_posts`, `open_content_library`, `search_publications`, `open_post_library`, `open_media_library`, `open_post_composer`, `open_publication_calendar`, `open_publication_delivery`, `validate_publications` |
| `mcp:write` | `create_post`, `edit_draft`, `delete_draft`, `cancel_scheduled_post` |
| `mcp:publish` | `publish_post`, `schedule_post` |
| Any authenticated client | `validate_post` |

For interactive editing use [Post Composer](../post-composer/README.md) in an MCP Apps host. The following tools also work with text-only clients.

The calendar and receipt use the read-only, app-only tools `update_publication_calendar` and `get_publication_delivery` for refreshes.

Ask “Show my connected accounts” to open `open_current_phase_workspace`. Select a card to browse that account’s posts. In a text-only client, use the returned account names and platforms.

1. Select an account with `list_accounts`. Call `create_post` with its `account_id`, a unique `idempotency_key` and `content` such as `{"platform":"bluesky","text":"Hello from Current Phase"}`. Reuse the key when retrying the same request.
2. Review the returned post. Use its `id` as `post_id` and its latest `revision` as `expected_revision` for subsequent changes. An edit takes a replacement `content` object. Deletion requires `confirm_delete: true`.
3. For immediate publication, call `publish_post` only after approval. For a future post, reopen `open_post_composer` with the returned `composer_id` and `schedule`. Use `{}` to pick a time or `{"publish_at":"2030-05-01T10:00:00+03:00"}` to propose one. For a saved draft, use `open_publication_calendar` with `post_id`. The user confirms in the calendar. Only the widget calls `schedule_post` in interactive clients.
4. Query `open_publication_delivery` with the post ID. A successful response to the submission itself means the post entered the queue. A `published` receipt includes the provider ID and a link when available.

Open the [Publishing Calendar](../publishing-calendar/README.md) with `open_publication_calendar`. The widget shows the selected week. Text clients receive the current UTC month by default. The tool also accepts an inclusive `from` and exclusive `until` and sorts by scheduled time or actual publication time for immediate posts. Pass `next_after` as `after` for the next page. The library sorts newest first and uses `before`. Both accept an optional account ID and a limit of 1–100.

A provider rejection produces `failed`. A timeout, missing receipt or interrupted worker produces `uncertain`. Check the destination before resubmitting. The worker never retries an uncertain delivery automatically.

Open the [Delivery Report](../delivery-report/README.md) with `open_publication_delivery`. Pass `post_id` for one publication, or browse deliveries by account and status.

## HTTP with an external identity provider

For a shared installation, configure an OAuth provider that issues signed JWT access tokens with the MCP resource as audience. Run the server behind a TLS reverse proxy. It listens on loopback by default. The release image listens on the container network behind Caddy.

For a Linux VPS with HTTPS and autostart, follow the [remote deployment guide](../docs/self-hosting.md). For a foreground process, run these commands from the repository root.

```sh
export CP_OIDC_ISSUER=https://identity.example.org
export CP_JWKS_URL=https://identity.example.org/keys
export CP_PUBLIC_URL=https://mcp.example.org/mcp
export CP_PORT=3080
npm --prefix mcp-server run http
```

Forward `/mcp` and `/.well-known/oauth-protected-resource/mcp` to the server. Keep the Authorization header and disable request body logging. The client must send a bearer token. The verifier checks the issuer, audience, signature, expiration and required claims `sub`, `iat` and `scope`. Supported algorithms are RS256 and ES256. The provider controls which scopes a client receives. Use a dedicated audience for MCP access tokens.

Each issuer and subject pair has its own accounts and posts. For HTTP account provisioning, set `CP_OIDC_SUBJECT` to the user's exact subject on the account CLI only. Keep the issuer and data directory identical across processes. The worker processes all owners in that installation.

## Data and development

The default data directory is `~/.current-phase-community`. Set `CP_DATA_DIR` to use another private directory on a local disk. The server stores posts and account names in SQLite and encrypts connector credentials using AES-256-GCM. The key lives in `credentials.key` beside the database. Protect both files and back up the key separately. Anyone with both files can decrypt credentials. Stop the worker and server before taking a filesystem backup.

- `src/core` defines the publication rules and the interfaces for account storage, posts, delivery and connectors.
- The [self-hosted backend](../self-hosted-backend/) opens SQLite and provides the account, post and media stores and the publication worker. Revision checks and job claims run as atomic updates.
- [Social Connectors](../social-connectors/README.md) provides the platform adapters, text validation and shared contracts. The server uses its platform list in the MCP schema.
- [Account Manager](../account-manager/README.md) stores account records and handles connection commands. The server checks its publication queue before disconnecting an account.
- `src/mcp.ts` defines the tool contracts. The transport entry points are `src/stdio.ts` and `src/http.ts`.
- `test` covers the protocol, storage, permissions, delivery and connector responses. Run `npm run check` for strict type checking.

This release covers text posts, Markdown articles, the interactive composer and structured MCP results. Media uploads, threads and managed OAuth are outside the current scope. A distribution license is pending.
