import { AccountManager, SqliteAccounts } from "@current-phase/account-manager";
import { ImageProcessor, MediaLibrary, SqliteMediaStore } from "@current-phase/media-library/server";
import { PublicationWorker, SqliteQueue } from "@current-phase/publishing-engine";
import { createConnectors } from "@current-phase/social-connectors";
import { openDatabase } from "./database.js";
import { SqlitePosts } from "./posts.js";

export function openBackend(directory?: string, request: typeof fetch = fetch) {
  const { db, key } = openDatabase(directory);
  try {
    const queue = new SqliteQueue(db);
    const accounts = new SqliteAccounts(db, key, (owner, id) => queue.hasPendingForAccount(owner, id));
    const connectors = createConnectors(request);
    return {
      accounts,
      posts: new SqlitePosts(db),
      accountManager: new AccountManager(accounts, connectors),
      media: new MediaLibrary(new SqliteMediaStore(db), new ImageProcessor()),
      queue,
      worker: new PublicationWorker(queue, accounts, connectors),
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}
