import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { initializeAccounts } from "@current-phase/account-manager";
import { initializeMedia } from "@current-phase/media-library/server";

const schema = `
  CREATE TABLE posts (
    owner TEXT NOT NULL, id TEXT NOT NULL, account_id TEXT NOT NULL,
    text TEXT NOT NULL, title TEXT, revision INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'draft',
    scheduled_at TEXT, claimed_at TEXT, published_at TEXT,
    external_id TEXT, external_url TEXT, error_code TEXT,
    created_at TEXT NOT NULL, request_key TEXT NOT NULL, request_hash TEXT NOT NULL,
    PRIMARY KEY (owner, id),
    UNIQUE (owner, request_key),
    FOREIGN KEY (owner, account_id) REFERENCES accounts(owner, id)
  ) STRICT;
  CREATE INDEX posts_due ON posts(status, scheduled_at, created_at);
  CREATE INDEX posts_by_owner ON posts(owner, created_at, id);
  CREATE INDEX posts_calendar ON posts(owner, scheduled_at, id);
`;

function loadKey(directory: string, databasePath: string) {
  const keyPath = join(directory, "credentials.key");
  if (!existsSync(keyPath) && !existsSync(databasePath)) {
    const temporary = mkdtempSync(join(directory, ".cp-key-"));
    try {
      const source = join(temporary, "credentials.key");
      writeFileSync(source, randomBytes(32), { flag: "wx", mode: 0o600 });
      // Publish a complete key without replacing a concurrent initializer's key.
      linkSync(source, keyPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  }
  const key = readFileSync(keyPath);
  if (key.length !== 32) throw new Error("Invalid credentials key");
  return key;
}

function enableWal(db: DatabaseSync) {
  const deadline = performance.now() + 5000;
  const wait = new Int32Array(new SharedArrayBuffer(4));
  // SQLite can return BUSY immediately when another process changes journal mode.
  for (;;) {
    try {
      if (db.prepare("PRAGMA journal_mode").get()?.journal_mode === "wal") return;
      if (db.prepare("PRAGMA journal_mode = WAL").get()?.journal_mode === "wal") return;
      throw new Error("Unable to enable SQLite WAL mode");
    } catch (error) {
      const code = (error as { errcode?: number }).errcode;
      if (code === undefined || (code & 255) !== 5 || performance.now() >= deadline) throw error;
      Atomics.wait(wait, 0, 0, 25);
    }
  }
}

export function openDatabase(directory = process.env.CP_DATA_DIR || join(homedir(), ".current-phase-community")) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const databasePath = join(directory, "community.sqlite");
  const key = loadKey(directory, databasePath);
  const db = new DatabaseSync(databasePath);
  try {
    db.function("fold_post_search", { deterministic: true }, value =>
      typeof value === "string" ? value.normalize("NFC").toLowerCase() : "");
    db.exec("PRAGMA busy_timeout = 5000");
    enableWal(db);
    db.exec("BEGIN IMMEDIATE");
    const version = db.prepare("PRAGMA user_version").get()?.user_version;
    if (version === 0) {
      initializeAccounts(db);
      db.exec(schema);
    } else if (version === 1) {
      db.exec("ALTER TABLE posts ADD COLUMN title TEXT");
    } else if (version !== 2 && version !== 3) {
      throw new Error("Unsupported database version");
    }
    if (version !== 3) {
      initializeMedia(db);
      db.exec("PRAGMA user_version = 3");
    }
    db.exec("COMMIT");
    return { db, key };
  } catch (error) {
    db.close();
    throw error;
  }
}
