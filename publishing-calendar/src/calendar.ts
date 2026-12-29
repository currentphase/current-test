export interface CalendarEntry {
  readonly id: string;
  readonly account_id: string;
  readonly content: { readonly platform: string; readonly text: string; readonly title?: string };
  readonly status: string;
  readonly scheduled_at: string | null;
  readonly published_at: string | null;
  readonly external_url: string | null;
  readonly error_code: string | null;
}

export interface CalendarQuery {
  from?: string;
  until?: string;
  account_id?: string;
  after?: string;
  limit: number;
  summary_only?: boolean;
}

export interface CalendarRange {
  from: string;
  until: string;
  account_id?: string;
  before?: string;
  limit: number;
}

export class CalendarError extends Error {
  readonly code = "INVALID_DATE";
}

export function entryTime(post: CalendarEntry) {
  return post.scheduled_at ?? post.published_at;
}

export class PublishingCalendar<T extends CalendarEntry> {
  constructor(
    private readonly list: (filter: CalendarRange) => readonly T[],
    private readonly accounts: () => readonly { id: string; name: string; platform: string }[],
  ) {}

  read(query: CalendarQuery, now = new Date()) {
    const { account_id, after, limit } = query;
    const summary = query.summary_only ?? (query.from === undefined);
    const start = new Date(now);
    start.setUTCDate(1);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    if ((query.from === undefined) !== (query.until === undefined)) {
      throw new CalendarError("Provide both the start and end of the range");
    }
    const from = query.from === undefined ? start : new Date(query.from);
    const until = query.until === undefined ? end : new Date(query.until);
    if (!(from < until)) throw new CalendarError("End time must follow the start time");
    const range = { from: from.toISOString(), until: until.toISOString() };
    const rows = this.list({ ...range, account_id, before: after, limit: limit + 1 });
    const page = rows.slice(0, limit);
    return {
      ...range,
      account_id: account_id ?? null,
      accounts: after ? [] : this.accounts(),
      custom_range: query.from !== undefined,
      posts: summary ? page.map(post => ({
        id: post.id, account_id: post.account_id,
        content: { platform: post.content.platform, title: post.content.title, text: post.content.text.slice(0, 240) },
        status: post.status, scheduled_at: post.scheduled_at, published_at: post.published_at,
        external_url: post.external_url, error_code: post.error_code,
      })) : page,
      next_after: rows.length > limit ? page.at(-1)?.id ?? null : null,
    };
  }
}
