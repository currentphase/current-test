# Post Composer

The package provides an editor for all 12 [publishing platforms](../social-connectors/README.md). The server exposes it through `open_post_composer`. MCP Apps hosts render the editor inline. Other clients receive structured draft data.

## Open the editor

- Use `{}` to start a blank post. If several destinations match, select one in the editor.
- Use `{"account_id":"ACCOUNT_ID","content":{"text":"Hello"}}` to prepare a new post.
- Include `content.title` and Markdown body text for WordPress.com, Dev.to, Hashnode, Medium and Ghost.
- Use `{"post_id":"POST_ID"}` to edit a saved draft. Adding `content.text` stages a replacement without saving it.
- Use `{"post_id":"POST_ID","text_only":true}` to read the stored text.

Opening the editor requires `mcp:read`. Saving requires `mcp:write`. Publishing and scheduling in the editor require both write and publish scopes. A saved draft retains its destination and revision. If another editor saves a newer revision, the server rejects the stale write.

The editor uses the same length checks as the social connectors. It saves through `create_post` or `edit_draft` and calls `publish_post` or `schedule_post` only after a separate confirmation. Scheduled times use the user's local timezone and are sent in UTC. The worker handles delivery.

Ask your assistant to compare layouts (`open_post_composer` with `compare_platforms: true`) to see how the current text and title fit across all 12 layouts. The comparison also works before connecting an account.

Use **Quality Check** to inspect the current text and title before saving. Changing the content or switching accounts closes the outdated report.

Drafts remain editable after their account is disconnected. The composer disables publishing and scheduling while the original account is unavailable.

## Development

Run these commands from `post-composer` with Node.js 24 or later.

```sh
npm --prefix ../social-connectors ci
npm --prefix ../account-manager ci
npm --prefix ../native-preview ci
npm --prefix ../multi-platform-preview ci
npm --prefix ../quality-check ci
npm ci
npm test
npx playwright install --only-shell chromium
npm run test:browser
```

Set `CP_BROWSER_PATH` to use an existing Chromium executable. The browser test uses a sandboxed iframe and a simulated host. It checks account selection, text limits, confirmation and the UTC timestamp without sending a real post.

`src/composer.ts` defines the draft operations and accepts an account reader and draft store. The widget lives in `widget/`. The build embeds its scripts, styles, icons and Onest font in a single HTML resource. The URI changes when the widget changes. The font license is included in `assets/Onest-OFL.txt`.

## Continue from chat

Ask for a publication time while editing a post. The assistant passes the current `composer_id` and a proposed `schedule` to `open_post_composer`. The same weekly calendar opens when you press **Schedule**. Proposed times appear in the browser’s local time zone. **Back to editor** returns to the post without saving or scheduling it.

The widget syncs edits to the self-hosted MCP process. Each user can only open their own editors. Unsaved editor sessions expire after an hour of inactivity, on server restart or when the cache of 128 editors fills up. Use **Save draft** to keep a post across restarts.
