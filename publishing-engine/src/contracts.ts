import type { Destination, PostContent, Receipt } from "@current-phase/social-connectors";

export interface PublicationDraft {
  readonly account_id: string;
  readonly content: PostContent;
}

export interface SchedulingStore<T extends PublicationDraft> {
  get(owner: string, id: string): T;
  submit(owner: string, id: string, revision: number, when: string | null): T;
  cancel(owner: string, id: string, revision: number): T;
}

export interface Delivery {
  readonly owner: string;
  readonly id: string;
  readonly account_id: string;
  readonly revision: number;
  readonly content: PostContent;
}

export interface DestinationReader {
  destination(owner: string, accountId: string): Destination;
}

export interface DeliveryQueue {
  claim(now: Date): Delivery | null;
  complete(delivery: Delivery, receipt: Receipt): void;
  fail(delivery: Delivery, status: "failed" | "uncertain", code: string): void;
  recoverInterrupted(before: Date): void;
}

export class SchedulingError extends Error {
  readonly code = "INVALID_DATE";
}
