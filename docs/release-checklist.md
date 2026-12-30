# Community Edition release checks

Record the Git revision, image digest, operating system and test date for each release. The deployment workflow uses a temporary test hostname and Caddy's internal CA. It does not sign in to a real provider.

| Gate | Evidence to collect before publication |
| --- | --- |
| Clean Ubuntu VPS | Run the deployment Quickstart on a fresh machine with only Git and Docker. Record peak and idle RAM, CPU, disk, architecture and workload |
| No social credentials | Start with the three required settings, then list accounts and expect an empty list |
| Prebuilt image | Pull the versioned GHCR image on a machine without registry credentials and compare the digest with the release |
| Key persistence | Check that the generated key is 32 bytes and identical after container replacement without printing it |
| First account | Connect a dedicated test profile under the same issuer and subject as the assistant |
| ChatGPT | Complete OAuth, list accounts, open a draft and confirm widget rendering |
| Claude | Repeat OAuth and draft checks with a compatible connector |
| Publication | Confirm an approved test post, provider receipt and delivery entry |
| Scheduled delivery | Schedule a second approved post, close the assistant and verify one delivery |
| Restart | Recreate containers and verify accounts, drafts, media and pending jobs |
| Upgrade | Move between two distinct image versions and verify old records and key material |
| Restore | Restore to a new volume, compare records and verify access before starting the worker |
| HTTPS | Verify a trusted public certificate, discovery, anonymous rejection and authenticated MCP |
| Config errors | Omit required values individually and check diagnostics for actionable messages and redaction |
| Privacy | Review the build context, final layers and bundled widgets for private code and credentials. Scan before pushing |

## Maintainers

Build and test a release candidate locally or in a private environment first. Run the deployment smoke test on staged images before making them public. The manual source workflow targets the currentphase/current-test repository and a v-prefixed tag matching package.json, optionally followed by an -rc.N suffix. It builds for Linux amd64. Keep the tag in compose.yaml and standalone instructions in sync. Remove pending-publication notices only after validating anonymous pulls and repository access.
