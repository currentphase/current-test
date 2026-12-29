# Post Library

Call `open_post_library` in an MCP Apps host to browse saved drafts and publication history. Search matches a literal fragment in either the title or body without case sensitivity. Filter by platform, status or account. Accounts with saved posts stay available in the filter after disconnection.

Open a row to read the full text, schedule or delivery time, and delivery status. A published post can include a link returned by the provider. The library is read-only. Use Post Composer to edit a draft.

## MCP access

The tool requires `mcp:read`. It accepts `search`, `platform`, `account_id`, `status`, `limit` and `before`. Results are sorted newest first and include a short excerpt. Pass the returned `next_before` as `before` with the same filters to read the next page. Use `open_publication_delivery` with a post ID to read its full details.

## Development

Run `npm ci` and `npm test` from this package directory. The browser test requires Playwright Chromium, or set `CP_BROWSER_PATH` to an installed executable and run `npm run test:browser`.
