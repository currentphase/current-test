import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import { validateText } from "./text.js";
import type { PlatformHttp } from "./http.js";

const snowflake = z.string().regex(/^\d+$/);

export class DiscordConnector implements SocialConnector {
  readonly platform = "discord";

  constructor(private readonly http: PlatformHttp) {}

  private async webhook(url: string) {
    if (!/^https:\/\/discord\.com\/api\/(?:v10\/)?webhooks\/\d+\/[a-zA-Z0-9_-]+$/.test(url)) {
      throw new DeliveryError("INVALID_WEBHOOK", false);
    }
    return this.http.json(url, z.object({
      type: z.literal(1), name: z.string(), channel_id: snowflake, guild_id: snowflake,
    }));
  }

  async connect(_target: string, credential: string) {
    const webhook = await this.webhook(credential);
    return { name: webhook.name, remoteId: webhook.channel_id, credential };
  }

  async publish(destination: Destination, text: string) {
    text = validateText(this.platform, text);
    const webhook = await this.webhook(destination.credential);
    if (webhook.channel_id !== destination.remoteId) throw new DeliveryError("CHANNEL_CHANGED", false);
    const message = await this.http.json(
      `${destination.credential}?wait=true`,
      z.object({ id: snowflake, channel_id: snowflake }),
      { publishing: true, body: { content: text, allowed_mentions: { parse: [] } } },
    );
    if (message.channel_id !== webhook.channel_id) throw new DeliveryError("INVALID_RECEIPT", true);
    return { id: message.id, url: `https://discord.com/channels/${webhook.guild_id}/${webhook.channel_id}/${message.id}` };
  }
}
