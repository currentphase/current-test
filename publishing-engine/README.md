# Publishing Engine

The package schedules and delivers posts through the Social Connectors registry. It works with the shared Community Edition SQLite database. The MCP server owns schema initialization, user permissions and confirmation. There is no separate database or migration for this package.

- `PublicationScheduler` validates content, checks the destination and converts future times with explicit UTC offsets to UTC. The scheduling store applies revision and status checks when committing the change.
- `SqliteQueue` atomically moves one due record to `publishing`. A receipt or failure updates only the claimed revision. Multiple workers can share the same local SQLite database.
- `PublicationWorker` resolves credentials through an injected destination reader and publishes through the platform connector. It records `published`, `failed` or `uncertain`. An interrupted claim becomes `uncertain` after five minutes. Uncertain deliveries are never retried automatically.

From `mcp-server` after building the repository, run `npm run worker`. Keep it running for scheduled posts. SIGINT and SIGTERM stop new claims and allow any in-progress send to finish. The worker polls once per second while idle.

For package tests, install Social Connectors dependencies, then run `npm ci` and `npm test` from this directory. The server integration suite covers two SQLite workers, destination credential changes and late responses after interrupted claims.
