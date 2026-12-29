# Social Connectors

The `@current-phase/social-connectors` package publishes text posts and Markdown articles on 12 platforms. It runs on Node.js 24 without a database or MCP client.

## Build and test

From this directory, run the following commands. The tests use simulated HTTP responses.

```sh
npm ci
npm test
```

## Use the public API

The registry accepts an optional `fetch` implementation for testing. Each connector resolves a destination with `connect` and returns a receipt with `publish`. The caller handles credential storage and scheduling.

```ts
import { createConnectors, validateText } from "@current-phase/social-connectors";

const telegram = createConnectors().get("telegram")!;
const text = validateText(telegram.platform, "New release available");
const destination = await telegram.connect("@example_channel", botToken);
const receipt = await telegram.publish(destination, text);
```

The example sends a real message when given a valid token. Treat the entire destination as sensitive because it contains the credential. A provider ID and URL are included when the platform returns them. Slack incoming webhooks return only an acknowledgement.

| Platform | Target | Credential |
| --- | --- | --- |
| X | Omit | User access token with `users.read`, `tweet.read`, `tweet.write` |
| Slack | Channel label | Channel-bound incoming webhook URL |
| WordPress.com | Numeric site ID | WordPress.com OAuth access token with permission to publish to the site |
| Bluesky | Handle on a Bluesky-hosted PDS | App password |
| Mastodon | Instance hostname | User access token with account read and status write permissions |
| Telegram | Channel handle or numeric ID | Bot token |
| Discord | Omit | Incoming webhook URL |
| Dev.to | Omit | Personal API key |
| Hashnode | Publication ID with active Pro plan | Personal access token with publishing access |
| Tumblr | Blog name | User OAuth token with write access to the blog |
| Medium | Omit | Existing legacy integration token with publishing access |
| Ghost | Ghost(Pro) Admin URL | Admin API key |

Use the [account CLI](../mcp-server/README.md#connect-accounts) to pass your own credentials over stdin. The connectors use the supplied token until you replace it through the account manager. Mastodon accepts `mastodon.social` and `mastodon.online` by default. To enable another trusted instance, add its hostname to the comma-separated `CP_MASTODON_HOSTS` in the CLI and worker environments.

WordPress.com, Dev.to, Hashnode, Medium and Ghost require a title. Pass it as the third argument to `publish` and supply the body as Markdown. The other seven platforms accept text posts. Slack only checks the format of a webhook at connection time because the provider offers no channel lookup on that endpoint. Changing a Slack webhook requires a new account connection.

Provider documentation for obtaining credentials and checking access

- [X](https://docs.x.com/x-api/posts/create-post), [Slack](https://docs.slack.dev/messaging/sending-messages-using-incoming-webhooks/), [WordPress.com](https://developer.wordpress.com/docs/api/1.1/post/sites/%24site/posts/new/)
- [Mastodon](https://docs.joinmastodon.org/methods/statuses/), [Dev.to](https://developers.forem.com/api/v1), [Hashnode](https://github.com/Hashnode/gql-skill/blob/main/skills/gql-api/references/mutations.md)
- [Tumblr](https://github.com/tumblr/docs), [Medium](https://github.com/Medium/medium-api-docs/blob/master/README.md), [Ghost](https://docs.ghost.org/admin-api/)

Every connector checks text before making a request. A `DeliveryError` exposes a safe error code and an `uncertain` flag. If the flag is true, check the destination before retrying because the provider may have accepted the post.

## Add a platform

Implement `SocialConnector` in a new adapter, add the platform to `src/contracts.ts` and define its text limits in `src/text.ts`. Register the adapter in `src/index.ts` and add tests for the provider response and invalid destinations. Update the [Account Manager](../account-manager/README.md) if the new platform has different connection arguments.
