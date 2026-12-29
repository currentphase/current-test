# Quality Check

Use **Quality Check** in Post Composer to inspect unsaved text for the selected destination, or call `validate_publications` from an MCP client. The tool reports account availability and platform match, text limits, required article titles and publication time. It shares the connector validation rules for all 12 platforms.

The check requires `mcp:read` and makes no writes or provider requests. It does not verify whether a provider will accept a credential at delivery time. It does not rewrite text or inspect media attachments.

Provide one of the following inputs to `validate_publications`.

- `content` with `platform`, `text` and optional `title`. Include `account_id` for destination verification and optionally `publish_at` as an ISO timestamp with offset.
- `post_ids` with up to 20 saved post IDs. An unavailable post produces a separate result without exposing its contents.

Each report includes the character counts and structured issues with a field, code and severity. A scheduled post that is already due gets a delivery warning. A past date proposed for a new post blocks the check.

Install Social Connectors dependencies, then run `npm ci` and `npm test` from this package directory. The Post Composer browser test covers the inline report.
