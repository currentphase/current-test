import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import sharp from "sharp";
import { ImageProcessor, MediaLibrary, SqliteMediaStore, initializeMedia } from "@current-phase/media-library";

test("media import validates, deduplicates per owner, and preserves original bytes", async t => {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  initializeMedia(db);
  const library = new MediaLibrary(new SqliteMediaStore(db), new ImageProcessor());
  const image = await sharp({ create: { width: 512, height: 128, channels: 3, background: "#2277ff" } })
    .png().withMetadata({ exif: { IFD0: { Artist: "private metadata" } } }).toBuffer();
  const first = await library.import("alice", "Скриншот.png", image);
  const duplicate = await library.import("alice", "renamed", image);
  const other = await library.import("bob", "Скриншот.png", image);
  assert.equal(first.id, duplicate.id);
  assert.notEqual(first.id, other.id);
  assert.deepEqual(Buffer.from(library.original("alice", first.id).bytes), image);
  assert.throws(() => library.original("alice", other.id), { code: "MEDIA_NOT_FOUND" });
  assert.throws(() => library.remove("bob", first.id), { code: "MEDIA_NOT_FOUND" });
  const result = library.list("alice", { search: "СКРИН", limit: 1, mime_type: "image/png", thumbnails: true });
  assert.deepEqual(result.assets, [first]);
  assert.equal(result.next_before, null);
  const preview = await sharp(Buffer.from(result.thumbnails[first.id], "base64")).metadata();
  assert.equal(preview.format, "webp");
  assert.equal(preview.width, 256);
  assert.equal(preview.exif, undefined);
  assert.deepEqual(library.list("alice", { limit: 1 }).thumbnails, {});
  await assert.rejects(library.import("alice", "fake.png", Buffer.from("<svg/>")), { code: "UNSUPPORTED_FORMAT" });
  await assert.rejects(library.import("alice", "corrupt.png", image.subarray(0, 30)), { code: "INVALID_IMAGE" });
  library.remove("alice", first.id);
  assert.deepEqual(library.list("alice", { limit: 1 }).assets, []);
});
