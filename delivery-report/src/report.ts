export const deliveryStatuses = ["queued", "scheduled", "publishing", "published", "failed", "uncertain"] as const;
export type DeliveryStatus = typeof deliveryStatuses[number];
export type ReportStatus = DeliveryStatus | "draft";

export interface DeliveryPost {
  id: string;
  account_id: string;
  content: { platform: string; text: string; title?: string };
  status: ReportStatus;
  scheduled_at: string | null;
  claimed_at: string | null;
  published_at: string | null;
  external_id: string | null;
  external_url: string | null;
  error_code: string | null;
}

export interface DeliveryQuery {
  account_id?: string;
  status?: DeliveryStatus;
  before?: string;
  limit: number;
}

export interface ReportAccount {
  id: string;
  name: string;
  platform: string;
}

export function publicPostLink(value: string | null) {
  const url = value && URL.canParse(value) ? new URL(value) : null;
  return url && url.protocol === "https:" && !url.username && !url.password ? url.href : null;
}

export class DeliveryReport<T extends DeliveryPost> {
  constructor(
    private readonly list: (query: DeliveryQuery) => readonly T[],
    private readonly get: (id: string) => T,
    private readonly accounts: () => readonly ReportAccount[],
  ) {}

  read(query: DeliveryQuery & { post_id?: string }) {
    const { post_id, limit, before, ...filters } = query;
    const accounts = before ? [] : this.accounts();
    const post = post_id ? this.get(post_id) : undefined;
    const rows = post ? [post] : this.list({ ...filters, before, limit: limit + 1 });
    const page = rows.slice(0, limit);
    return {
      ...(post ? { post } : {}),
      post_id: post_id ?? null,
      entries: page.map(deliveryEntry),
      accounts,
      filters,
      next_before: rows.length > limit ? page.at(-1)?.id ?? null : null,
    };
  }
}

export const outcomes: Record<ReportStatus, { label: string; description: string }> = {
  draft: { label: "Draft", description: "This post has not been submitted for delivery" },
  queued: { label: "In queue", description: "Waiting for the publication worker" },
  scheduled: { label: "Scheduled", description: "Waiting for the scheduled time" },
  publishing: { label: "Sending", description: "The publication worker is processing this post" },
  published: { label: "Published", description: "The platform confirmed publication" },
  failed: { label: "Publication failed", description: "The worker recorded a delivery failure" },
  uncertain: { label: "Delivery unconfirmed", description: "Check the destination before resubmitting this post" },
};

export function deliveryEntry(row: DeliveryPost) {
  return {
    id: row.id,
    account_id: row.account_id,
    platform: row.content.platform,
    excerpt: (row.content.title ?? row.content.text).slice(0, 240).toWellFormed(),
    status: row.status,
    scheduled_at: row.scheduled_at,
    claimed_at: row.claimed_at,
    published_at: row.published_at,
    external_id: row.status === "published" ? row.external_id : null,
    external_url: row.status === "published" ? publicPostLink(row.external_url) : null,
    error_code: row.status === "failed" || row.status === "uncertain" ? row.error_code : null,
  };
}
