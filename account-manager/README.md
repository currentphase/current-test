# Account Manager

The `@current-phase/account-manager` package verifies social accounts, stores encrypted credentials and manages account connections by owner. Its only runtime dependency is the sibling Social Connectors package.

## Run tests

From `account-manager`, use Node.js 24 or later.

```sh
npm --prefix ../social-connectors ci
npm ci
npm test
```

Tests use in-memory SQLite and simulated provider responses.

## Connection lifecycle

Use the [server CLI](../mcp-server/README.md#connect-accounts) to provide credentials through standard input. The account manager returns only the account ID, platform and display name.

| Command | Behavior |
| --- | --- |
| `list` | List active connections for the current owner |
| `connect PLATFORM [TARGET]` | Connect an account using the platform's credential and target |
| `reconnect ACCOUNT_ID [TARGET]` | Replace a credential after checking the original destination |
| `disconnect ACCOUNT_ID` | Remove the credential and retain the account record for publication history |

Use the [platform credential table](../social-connectors/README.md#use-the-public-api) for the target format. A rejected credential or a different provider destination leaves the previous connection intact. A disconnected account or a replacement Slack webhook requires a new connection.

## Embedding

Call `initializeAccounts(db)` when initializing the SQLite schema. Construct `SqliteAccounts` with that database, the installation's 32-byte key and a synchronous callback that checks for pending publications. The callback runs under the same SQLite write lock as disconnection. For applications without a queue, return false.

Pass the store and the connector registry to `AccountManager`. The library expects a trusted owner identifier from the caller. Use `AccountReader` for account lookups and reserve `DestinationReader` for the worker because it can decrypt the credential. The CLI adapter `runAccountCommand` accepts a credential reader supplied by the host.

The SQLite adapter preserves the version 1 account table and encrypted record format. AES-256-GCM binds each credential to its owner, account ID and platform. Keep the key and database private.
