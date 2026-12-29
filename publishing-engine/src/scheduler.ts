import { validateContent } from "@current-phase/social-connectors";
import { z } from "zod";
import { SchedulingError, type PublicationDraft, type SchedulingStore } from "./contracts.js";

const publishTime = z.iso.datetime({ offset: true });

export class PublicationScheduler<T extends PublicationDraft> {
  constructor(
    private readonly store: SchedulingStore<T>,
    private readonly account: (owner: string, id: string) => unknown,
  ) {}

  submit(owner: string, id: string, revision: number, publishAt?: string, now = new Date()): T {
    const post = this.store.get(owner, id);
    this.account(owner, post.account_id);
    validateContent(post.content);
    let when: string | null = null;
    if (publishAt !== undefined) {
      const parsed = publishTime.safeParse(publishAt);
      if (!parsed.success || !(Date.parse(parsed.data) > now.getTime())) {
        throw new SchedulingError("Choose a future time with an explicit UTC offset");
      }
      when = new Date(parsed.data).toISOString();
    }
    return this.store.submit(owner, id, revision, when);
  }

  cancel(owner: string, id: string, revision: number): T {
    return this.store.cancel(owner, id, revision);
  }
}
