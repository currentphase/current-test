# Native Preview

The package provides the platform-specific presentation for the [Post Composer](../post-composer/). Its 12 layouts cover feeds, channel messages and articles. The editor keeps ownership of the title and text inputs. Switching destinations changes the layout while preserving the unsaved body.

The layout uses the Current Phase platform icons, the original Telegram pattern and colors from the production widget. It displays account names and initials from the connected destination. Feed action icons are visual only and carry no fabricated metrics.

The previews represent editable text and Markdown article bodies. Media, engagement data and provider-generated formatting are outside this version.

After building [Social Connectors](../social-connectors/), run `npm ci` and `npm test` from this package. The composer browser test also checks every layout at mobile width.
