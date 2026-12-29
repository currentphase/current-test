# Media Library

The library stores original JPEG, PNG and WebP files in the local Community Edition database. Each imported still image is limited to 20 MiB and 25 million pixels. Identical originals imported by the same owner reuse the existing record. The original is preserved byte for byte. The generated WebP preview excludes source metadata.

From `mcp-server` after building the project, run:

```sh
npm run media -- import ./photo.png
npm run media -- list
npm run media -- export IMAGE_ID ./photo-copy.png
npm run media -- remove IMAGE_ID --confirm
```

Export creates a new file and refuses to overwrite an existing one. For HTTP installations, use the same `CP_DATA_DIR`, `CP_OIDC_ISSUER` and `CP_OIDC_SUBJECT` as for the account CLI. Files are scoped to that owner.

Open the widget with `open_media_library`. It requires `mcp:read` and supports file name search, format filters and cursor pagination. The widget shows thumbnails, dimensions, format, size and import date. The tool returns only previews and metadata. Import, export and removal run locally through the CLI.

This version is a standalone image library. Composer attachments, video and provider media publishing are outside its scope.

Run `npm ci` and `npm test` from this package directory. The browser test requires Playwright Chromium, or set `CP_BROWSER_PATH` and run `npm run test:browser`.
