export const platforms = [
  "x", "slack", "wordpress", "bluesky", "mastodon", "telegram", "discord",
  "devto", "hashnode", "tumblr", "medium", "ghost",
] as const;
export type Platform = typeof platforms[number];

export interface PostContent {
  readonly platform: Platform;
  readonly text: string;
  readonly title?: string;
}

export interface Article {
  readonly text: string;
  readonly title: string;
}

export interface Destination {
  readonly remoteId: string;
  readonly name: string;
  readonly credential: string;
}

export interface Receipt {
  readonly id: string | null;
  readonly url: string | null;
}

export interface SocialConnector {
  readonly platform: Platform;
  connect(target: string, credential: string): Promise<Destination>;
  publish(destination: Destination, text: string, title?: string): Promise<Receipt>;
}

export class DeliveryError extends Error {
  constructor(readonly code: string, readonly uncertain: boolean, message = code) {
    super(message);
  }
}
