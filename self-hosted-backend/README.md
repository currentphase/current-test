# Self-Hosted Backend

The backend runs Community Edition storage and background publishing on one machine using Node.js 24 and SQLite. It provides post storage, encrypted account credentials, the media library and the publication worker as a local API. The sibling [MCP server](../mcp-server/) provides stdio and HTTP access.

## Run a worker

From the repository root, install the backend packages and build. The worker does not need the widget builds.

```sh
npm --prefix social-connectors ci
npm --prefix account-manager ci
npm --prefix publishing-engine ci
npm --prefix media-library ci
npm --prefix self-hosted-backend ci
npm --prefix self-hosted-backend run build
npm --prefix self-hosted-backend run worker
```

For the MCP interface and the account and media CLIs, follow the [server setup](../mcp-server/README.md). Keep `CP_DATA_DIR` identical for each process in an installation. The existing `npm run worker` command in `mcp-server` starts the same worker.

## Storage and upgrades

The data directory defaults to `~/.current-phase-community`. It contains `community.sqlite` and `credentials.key`. Keep both files together when moving the installation. For a filesystem backup, stop writers first and protect the key and database. Back up or transfer the key through a private channel because it decrypts the saved account credentials.

The first process creates the key atomically. Schema versions 1 and 2 upgrade in place to version 3 when opened. An existing version 3 database opens directly. A missing key in an existing installation must be recovered from its backup. Use local disk so the server and worker can share SQLite locking and WAL mode.

## Local API

`openBackend(directory?, fetch?)` opens the installation and provides `accounts`, `posts`, `media`, the worker and `close()`. Pass a trusted owner identifier to the storage APIs. The MCP layer enforces scopes and isolates identities based on the configured transport. Close the backend after the worker stops.

After installing the packages, run `npm --prefix self-hosted-backend test` from the repository root. Tests use temporary databases and simulated provider responses.
