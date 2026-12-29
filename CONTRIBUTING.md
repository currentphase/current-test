# Contributing to Current Phase

Bug fixes, documentation, tests and new social connectors are welcome. Read the [Code of conduct](./CODE_OF_CONDUCT.md) before joining the discussion.

## Start with an issue

- **Found a bug?** Share the steps to reproduce it, what you expected and what happened. Include your Node.js version and MCP client if relevant.
- **Want a new integration?** [Suggest a platform](https://github.com/currentphase/current-test/issues/new?template=new-integration.md) and link to its official publishing API.
- **Planning a larger change?** Open an [issue](https://github.com/currentphase/current-test/issues) to discuss the behavior and scope before you start. Small fixes and documentation updates can go straight to a pull request.

Keep account credentials, private posts and identifying information out of public issues, screenshots and logs.

## Run locally

Fork the repository if you have fork access, clone it and create a branch. You’ll need Git and Node.js 24 or later.

```bash
git switch -c my-change
npm run setup
```

See the [Quickstart](./README.md#quickstart) for connecting an MCP client and opening your first draft.

## Check your change

Run `npm test` from the package you changed. For behavior that crosses packages, run the MCP server tests from the repository root.

```bash
npm --prefix mcp-server test
```

If you changed the composer UI, run its browser tests. Other widget packages have their own `test:browser` scripts, listed in the [CI workflow](./.github/workflows/check.yml).

```bash
npm exec --prefix post-composer -- playwright install --only-shell chromium
npm --prefix post-composer run test:browser
```

For a new connector, follow the [Social Connectors guide](./social-connectors/README.md). Document the required account type, permissions and supported content. Use simulated provider responses for automated tests.

## Open a pull request

Describe what changed and how you verified it. Link the issue if there is one. For visible changes, include a screenshot or a short recording. Contributions to the Community Edition source code are under the [project license](./LICENSE).
