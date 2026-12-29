export const postStatuses = ["draft", "queued", "scheduled", "publishing", "published", "failed", "uncertain"] as const;
export type LibraryStatus = typeof postStatuses[number];

export interface LibraryPost {
  id: string;
  account_id: string;
  content: { platform: string; text: string; title?: string };
  status: LibraryStatus;
  revision: number;
  scheduled_at: string | null;
  published_at: string | null;
  external_url: string | null;
  error_code: string | null;
}

export interface LibraryQuery<P extends string> {
  account_id?: string;
  platform?: P;
  status?: LibraryStatus;
  search?: string;
  before?: string;
  limit: number;
}

export interface LibraryAccount {
  id: string;
  platform: string;
  name: string;
}

export class PostLibrary<P extends string, T extends LibraryPost> {
  constructor(
    private readonly list: (query: LibraryQuery<P>) => readonly T[],
    private readonly accounts: () => readonly LibraryAccount[],
  ) {}

  read(query: LibraryQuery<P>) {
    const { limit, search, before, ...filters } = query;
    const applied = { ...filters, search: search?.trim() || undefined };
    const rows = this.list({ ...applied, before, limit: limit + 1 });
    const page = rows.slice(0, limit);
    return {
      filters: applied,
      accounts: before ? [] : this.accounts(),
      posts: page.map(({ id, account_id, content, status, scheduled_at, published_at }) => ({
        id, account_id, status, scheduled_at, published_at,
        content: {
          platform: content.platform,
          title: content.title,
          text: content.text.length > 240 ? content.text.slice(0, 240).toWellFormed() + "…" : content.text,
        },
      })),
      next_before: rows.length > limit ? page.at(-1)?.id ?? null : null,
    };
  }
}
