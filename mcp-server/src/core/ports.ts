import type { DraftStore } from "@current-phase/post-composer";
import type { LibraryAccount } from "@current-phase/post-library";
import type { SchedulingStore } from "@current-phase/publishing-engine";
import type { Post, PostFilter } from "./model.js";

export interface PostStore extends DraftStore<Post>, SchedulingStore<Post> {
  libraryAccounts(owner: string): LibraryAccount[];
  list(owner: string, filter: PostFilter): Post[];
}
