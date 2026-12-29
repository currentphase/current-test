import twitterText from "twitter-text";
import { DeliveryError, type Article, type Platform, type PostContent } from "./contracts.js";

export { platforms } from "./contracts.js";

interface Capability {
  name: string;
  limit: number;
  titleLimit?: number;
  target?: string;
}

export const capabilities: Record<Platform, Capability> = {
  x: { name: "X", limit: 280 },
  slack: { name: "Slack", limit: 3000, target: "CHANNEL_LABEL" },
  wordpress: { name: "WordPress.com", limit: 40000, titleLimit: 256, target: "SITE_ID" },
  bluesky: { name: "Bluesky", limit: 300, target: "HANDLE" },
  mastodon: { name: "Mastodon", limit: 500, target: "INSTANCE" },
  telegram: { name: "Telegram", limit: 4096, target: "CHANNEL" },
  discord: { name: "Discord", limit: 2000 },
  devto: { name: "Dev.to", limit: 40000, titleLimit: 128 },
  hashnode: { name: "Hashnode", limit: 40000, titleLimit: 128, target: "PUBLICATION_ID" },
  tumblr: { name: "Tumblr", limit: 4096, target: "BLOG_NAME" },
  medium: { name: "Medium", limit: 40000, titleLimit: 100 },
  ghost: { name: "Ghost", limit: 40000, titleLimit: 255, target: "ADMIN_URL" },
};

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function measureText(platform: Platform, text: string) {
  const value = text.trim();
  const { limit } = capabilities[platform];
  if (platform === "x") {
    const parsed = twitterText.parseTweet(value);
    return { count: parsed.weightedLength, limit, valid: parsed.valid };
  }
  if (platform === "bluesky") {
    const count = [...graphemes.segment(value)].length;
    const bytes = new TextEncoder().encode(value).length;
    return { count, limit, bytes, valid: count > 0 && count <= limit && bytes <= 3000 };
  }
  return { count: value.length, limit, valid: value.length > 0 && value.length <= limit };
}

export function validateContent(content: PostContent): PostContent {
  const { platform, title } = content;
  const text = validateText(platform, content.text);
  const heading = validateTitle(platform, title);
  return heading === undefined ? { platform, text } : { platform, text, title: heading };
}

export function validateTitle(platform: Platform, title?: string) {
  const { titleLimit } = capabilities[platform];
  if (!titleLimit) {
    if (title !== undefined) throw new DeliveryError("UNSUPPORTED_TITLE", false, "This platform does not accept a title");
    return undefined;
  }
  const heading = title?.trim();
  if (!heading) throw new DeliveryError("TITLE_REQUIRED", false, "Enter an article title");
  if (heading.length > titleLimit || /[\r\n]/.test(heading)) {
    throw new DeliveryError("INVALID_TITLE", false, `Use a single line of up to ${titleLimit} characters`);
  }
  return heading;
}

export function validateArticle(platform: Platform, text: string, title?: string): Article {
  const content = validateContent({ platform, text, title });
  if (!content.title) throw new DeliveryError("TITLE_REQUIRED", false);
  return { text: content.text, title: content.title };
}

export function validateText(platform: Platform, text: string) {
  const value = text.trim();
  if (!value) throw new DeliveryError("EMPTY_POST", false, "Enter a message");
  const { valid, limit } = measureText(platform, value);
  if (!valid) {
    const message = platform === "bluesky"
      ? "Bluesky allows 300 graphemes and 3,000 UTF-8 bytes"
      : `This destination allows up to ${limit} characters`;
    throw new DeliveryError("TEXT_LIMIT", false, message);
  }
  return value;
}
