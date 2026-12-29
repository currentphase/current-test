import type { Platform, PostContent } from "@current-phase/social-connectors";

export type PostStatus = "draft" | "queued" | "scheduled" | "publishing" | "published" | "failed" | "uncertain";

export interface Post {
  readonly id: string;
  readonly account_id: string;
  readonly content: PostContent;
  readonly revision: number;
  readonly status: PostStatus;
  readonly scheduled_at: string | null;
  readonly claimed_at: string | null;
  readonly published_at: string | null;
  readonly external_id: string | null;
  readonly external_url: string | null;
  readonly error_code: string | null;
}

export type PostFilter = {
  account_id?: string;
  status?: PostStatus;
  platform?: Platform;
  search?: string;
  delivery_only?: boolean;
  limit: number;
  before?: string;
} & ({ from: string; until: string } | { from?: never; until?: never });

export class PostStoreError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}
