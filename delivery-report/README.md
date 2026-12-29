# Delivery Report

Open `open_publication_delivery` to browse the current queue and delivery outcomes. Filter by account or status, or pass `post_id` to inspect one publication. The report shows the scheduled time, when the worker started, when the provider confirmed publication, and any provider ID or link available.

The report requires `mcp:read` and makes no writes or provider calls. Use **Refresh** to read the latest stored state. A successful provider acknowledgement can have no URL or ID, as with Slack incoming webhooks. An uncertain result does not imply failure. Check the destination before submitting a replacement.

The list excludes drafts and sorts by post creation time, newest first. Pass the returned `next_before` as `before` with the same filters to read the next page. Single-post queries retain the full `post` object for existing MCP clients.

Run `npm ci` and `npm test` from this package directory. The browser test requires Playwright Chromium, or set `CP_BROWSER_PATH` and run `npm run test:browser`.
