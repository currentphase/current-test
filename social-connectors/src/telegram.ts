import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import { validateText } from "./text.js";
import type { PlatformHttp } from "./http.js";

const channel = z.object({
  id: z.int(),
  type: z.literal("channel"),
  title: z.string(),
  username: z.string().regex(/^[a-zA-Z0-9_]+$/).optional(),
});

export class TelegramConnector implements SocialConnector {
  readonly platform = "telegram";

  constructor(private readonly http: PlatformHttp) {}

  private api(token: string) {
    if (!/^\d+:[a-zA-Z0-9_-]+$/.test(token)) throw new DeliveryError("INVALID_BOT_TOKEN", false);
    return `https://api.telegram.org/bot${token}`;
  }

  async connect(target: string, credential: string) {
    const response = await this.http.json(
      `${this.api(credential)}/getChat`,
      z.object({ ok: z.literal(true), result: channel }),
      { body: { chat_id: target } },
    );
    return { name: response.result.title, remoteId: String(response.result.id), credential };
  }

  async publish(destination: Destination, text: string) {
    text = validateText(this.platform, text);
    const response = await this.http.json(
      `${this.api(destination.credential)}/sendMessage`,
      z.object({ ok: z.literal(true), result: z.object({ message_id: z.int().positive(), chat: channel }) }),
      { body: { chat_id: destination.remoteId, text }, publishing: true },
    );
    const { message_id, chat } = response.result;
    if (String(chat.id) !== destination.remoteId) throw new DeliveryError("INVALID_RECEIPT", true);
    return { id: String(message_id), url: chat.username ? `https://t.me/${chat.username}/${message_id}` : null };
  }
}
