# Multi-Platform Preview

Ask your assistant to compare layouts (`open_post_composer` with `compare_platforms: true`) in [Post Composer](../post-composer/) to see the same draft across the 12 publishing platforms. The cards use [Native Preview](../native-preview/) for layout and the connector package for character counts and title requirements. They update locally as the draft changes. The composer keeps its original destination and saves through the existing controls.

The comparison uses the selected account for its platform and any unambiguous connected account for the others. If a platform has zero or multiple matching accounts, the card uses the platform name. All 12 cards are available before account setup.

The panel displays text and article titles as plain text in each layout. It makes no MCP calls and does not change the draft or queue.

Build Social Connectors first, install Native Preview's dependencies, then run `npm ci` and `npm test` from this package. The composer browser test covers the panel at mobile width.
