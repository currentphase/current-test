# Publishing Calendar

Call `open_publication_calendar` to open the calendar in an MCP Apps host. Browse weeks or months, select a day and filter by connected account. The calendar shows the scheduled time and current delivery status. Immediately published posts use their actual publication time. A successful delivery can include a provider link.

The calendar uses the browser timezone, including daylight saving changes. It requests entries in UTC and displays times in the browser's locale. Select **Refresh** to read the latest delivery status.

## MCP access

The tool requires `mcp:read`. Without dates it returns a summary of the current UTC month for text clients. To read a range, provide both `from` (inclusive) and `until` (exclusive) as ISO timestamps. Use `account_id` to filter and use the returned `next_after` value as `after` for the next page. Use `summary_only: true` to request excerpts for an explicit range.

Confirm a saved draft in the calendar or schedule from [Post Composer](../post-composer/). Use the server's `cancel_scheduled_post` tool to return a pending publication to drafts.

## Development

Run `npm ci` and `npm test` from this package directory. The browser test requires Playwright Chromium, or set `CP_BROWSER_PATH` to an installed executable and run `npm run test:browser`.
