import { createHash, randomUUID } from "node:crypto";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { MediaError, type MediaAsset, type MediaQuery, type MediaStore, type PreparedImage } from "./model.js";

const columns = "id, name, mime_type, size, width, height, created_at";
type Row = Record<string, SQLOutputValue>;

function asset(row: Row): MediaAsset {
  return {
    id: row.id as string, name: row.name as string, mime_type: row.mime_type as MediaAsset["mime_type"],
    size: row.size as number, width: row.width as number, height: row.height as number, created_at: row.created_at as string,
  };
}

export function initializeMedia(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS media_assets (
      owner TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, mime_type TEXT NOT NULL,
      size INTEGER NOT NULL, width INTEGER NOT NULL, height INTEGER NOT NULL,
      created_at TEXT NOT NULL, digest TEXT NOT NULL, original BLOB NOT NULL, thumbnail BLOB NOT NULL,
      PRIMARY KEY (owner, id), UNIQUE (owner, digest)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS media_by_owner ON media_assets(owner, created_at, id);
  `);
}

export class SqliteMediaStore implements MediaStore {
  constructor(private readonly db: DatabaseSync) {
    db.function("fold_media_name", { deterministic: true }, value =>
      typeof value === "string" ? value.normalize("NFC").toLowerCase() : "");
  }

  save(owner: string, name: string, bytes: Buffer, image: PreparedImage) {
    const digest = createHash("sha256").update(bytes).digest("hex");
    const row = this.db.prepare(`
      INSERT INTO media_assets (owner, id, name, mime_type, size, width, height, created_at, digest, original, thumbnail)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (owner, digest) DO UPDATE SET digest = excluded.digest
      RETURNING ${columns}
    `).get(owner, randomUUID(), name, image.mimeType, bytes.length, image.width, image.height,
      new Date().toISOString(), digest, bytes, image.thumbnail);
    return asset(row!);
  }

  list(owner: string, query: MediaQuery) {
    const { mime_type, search, before, limit, thumbnails } = query;
    const rows = this.db.prepare(`
      SELECT ${columns}${thumbnails ? ", thumbnail" : ""} FROM media_assets
      WHERE owner = ? AND (? IS NULL OR mime_type = ?)
        AND (? IS NULL OR instr(fold_media_name(name), fold_media_name(?)) > 0)
        AND (? IS NULL OR (created_at, id) < (
          SELECT created_at, id FROM media_assets WHERE owner = ? AND id = ?
        ))
      ORDER BY created_at DESC, id DESC LIMIT ?
    `).all(owner, mime_type ?? null, mime_type ?? null, search ?? null, search ?? null,
      before ?? null, owner, before ?? null, limit);
    return rows.map(row => ({ asset: asset(row), thumbnail: row.thumbnail as Uint8Array | undefined }));
  }

  get(owner: string, id: string) {
    const row = this.db.prepare(`SELECT ${columns}, original FROM media_assets WHERE owner = ? AND id = ?`).get(owner, id);
    if (!row) throw new MediaError("MEDIA_NOT_FOUND", "Image unavailable");
    return { asset: asset(row), bytes: row.original as Uint8Array };
  }

  remove(owner: string, id: string) {
    const result = this.db.prepare("DELETE FROM media_assets WHERE owner = ? AND id = ?").run(owner, id);
    if (!result.changes) throw new MediaError("MEDIA_NOT_FOUND", "Image unavailable");
  }
}
