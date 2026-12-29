import { BlueskyConnector } from "./bluesky.js";
import { DiscordConnector } from "./discord.js";
import { PlatformHttp } from "./http.js";
import { TelegramConnector } from "./telegram.js";
import { XConnector } from "./x.js";
import { SlackConnector } from "./slack.js";
import { WordPressConnector } from "./wordpress.js";
import { MastodonConnector } from "./mastodon.js";
import { DevToConnector } from "./devto.js";
import { HashnodeConnector } from "./hashnode.js";
import { TumblrConnector } from "./tumblr.js";
import { MediumConnector } from "./medium.js";
import { GhostConnector } from "./ghost.js";
import type { Platform, SocialConnector } from "./contracts.js";

export { DeliveryError, platforms } from "./contracts.js";
export type { Destination, Platform, PostContent, Receipt, SocialConnector } from "./contracts.js";
export { capabilities, measureText, validateContent, validateText, validateTitle } from "./text.js";
export { BlueskyConnector, DiscordConnector, PlatformHttp, TelegramConnector };

export function createConnectors(request: typeof fetch = fetch): ReadonlyMap<Platform, SocialConnector> {
  const http = new PlatformHttp(request);
  const connectors = [
    new XConnector(http),
    new SlackConnector(http),
    new WordPressConnector(http),
    new BlueskyConnector(http),
    new MastodonConnector(http),
    new TelegramConnector(http),
    new DiscordConnector(http),
    new DevToConnector(http),
    new HashnodeConnector(http),
    new TumblrConnector(http),
    new MediumConnector(http),
    new GhostConnector(http),
  ];
  return new Map<Platform, SocialConnector>(connectors.map(connector => [connector.platform, connector]));
}
