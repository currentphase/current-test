import { randomUUID } from "node:crypto";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type { Destination, Platform } from "@current-phase/social-connectors";
import { AccountError, type Account, type AccountStore, type DestinationReader } from "./contracts.js";
import { CredentialVault } from "./credentials.js";

function toAccount(row: Record<string, SQLOutputValue>): Account {
  return { id: row.id as string, name: row.name as string, platform: row.platform as Platform };
}

export function initializeAccounts(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      owner TEXT NOT NULL, id TEXT NOT NULL, platform TEXT NOT NULL,
      name TEXT NOT NULL, credentials BLOB,
      PRIMARY KEY (owner, id)
    ) STRICT
  `);
}

export class SqliteAccounts implements AccountStore, DestinationReader {
  private readonly vault: CredentialVault;

  constructor(
    private readonly db: DatabaseSync,
    key: Buffer,
    private readonly hasPendingPosts: (owner: string, id: string) => boolean,
  ) {
    this.vault = new CredentialVault(key);
  }

  listAccounts(owner: string): Account[] {
    return this.db.prepare(`
      SELECT id, platform, name FROM accounts
      WHERE owner = ? AND credentials IS NOT NULL ORDER BY name, id
    `).all(owner).map(toAccount);
  }

  account(owner: string, id: string): Account {
    const row = this.db.prepare(`
      SELECT id, platform, name FROM accounts WHERE owner = ? AND id = ? AND credentials IS NOT NULL
    `).get(owner, id);
    if (!row) throw new AccountError("ACCOUNT_NOT_FOUND", "Account unavailable");
    return toAccount(row);
  }

  saveAccount(owner: string, platform: Platform, destination: Destination): Account {
    const id = randomUUID();
    const credentials = this.vault.seal(owner, id, platform, destination);
    this.db.prepare(`
      INSERT INTO accounts (owner, id, platform, name, credentials) VALUES (?, ?, ?, ?, ?)
    `).run(owner, id, platform, destination.name, credentials);
    return { id, platform, name: destination.name };
  }

  destination(owner: string, id: string): Destination {
    const row = this.db.prepare(`
      SELECT platform, credentials FROM accounts WHERE owner = ? AND id = ? AND credentials IS NOT NULL
    `).get(owner, id);
    if (!row) throw new AccountError("ACCOUNT_NOT_FOUND", "Account unavailable");
    return this.vault.open(owner, id, row.platform as Platform, row.credentials as Uint8Array);
  }

  replaceCredentials(owner: string, id: string, destination: Destination): Account {
    const account = this.account(owner, id);
    const current = this.destination(owner, id);
    if (current.remoteId !== destination.remoteId) {
      throw new AccountError("DESTINATION_CHANGED", "The new credentials point to a different destination");
    }
    const credentials = this.vault.seal(owner, id, account.platform, destination);
    const result = this.db.prepare(`
      UPDATE accounts SET name = ?, credentials = ?
      WHERE owner = ? AND id = ? AND credentials IS NOT NULL
    `).run(destination.name, credentials, owner, id);
    if (!result.changes) throw new AccountError("ACCOUNT_NOT_FOUND", "Account unavailable");
    return { ...account, name: destination.name };
  }

  removeAccount(owner: string, id: string) {
    // The pending-job check and credential removal must share a write lock.
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.account(owner, id);
      if (this.hasPendingPosts(owner, id)) {
        throw new AccountError("DISCONNECT_FAILED", "Cancel pending posts before disconnecting");
      }
      this.db.prepare("UPDATE accounts SET credentials = NULL WHERE owner = ? AND id = ?").run(owner, id);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
