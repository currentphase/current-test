import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { localIdentity } from "./owner.js";

export const secret = () => randomBytes(32).toString("base64url");
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
type Kind = "client" | "pair" | "request" | "code" | "access" | "refresh" | "spent";

export class GrantStore {
  private readonly db: DatabaseSync;
  private readonly namespace: string;

  constructor(identity: ReturnType<typeof localIdentity>) {
    mkdirSync(identity.directory, { recursive: true, mode: 0o700 });
    this.namespace = digest(JSON.stringify([identity.resource, identity.owner]));
    this.db = new DatabaseSync(join(identity.directory, "oauth.sqlite"));
    this.db.exec(`PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS grants (
        namespace TEXT, kind TEXT, hash TEXT, value TEXT, expires INTEGER, family TEXT,
        PRIMARY KEY(namespace,kind,hash)
      ) STRICT;
      CREATE INDEX IF NOT EXISTS expiry ON grants(expires);`);
  }

  transaction<T>(work: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  save(kind: Kind, key: string, value: unknown, seconds: number, family = "") {
    this.db.prepare("DELETE FROM grants WHERE expires <= ?").run(Date.now());
    this.db.prepare("INSERT INTO grants VALUES (?,?,?,?,?,?)")
      .run(this.namespace, kind, digest(key), JSON.stringify(value), Date.now() + seconds * 1000, family);
  }

  lookup<T>(kind: Kind, key: string, consume = false): T | undefined {
    const query = consume ? "DELETE FROM grants" : "SELECT value FROM grants";
    const row = this.db.prepare(query + " WHERE namespace=? AND kind=? AND hash=? AND expires>?" +
      (consume ? " RETURNING value" : "")).get(this.namespace, kind, digest(key), Date.now());
    if (row) return JSON.parse(row.value as string) as T;
    return undefined;
  }

  pair() {
    const value = secret();
    this.transaction(() => {
      this.db.prepare("DELETE FROM grants WHERE namespace=? AND kind='pair'").run(this.namespace);
      this.save("pair", value, true, 300);
    });
    return value;
  }

  revoke(family?: string) {
    if (family) this.db.prepare("DELETE FROM grants WHERE namespace=? AND family=?").run(this.namespace, family);
    else this.db.prepare("DELETE FROM grants WHERE namespace=? AND kind!='client'").run(this.namespace);
  }

  close() { this.db.close(); }
}
