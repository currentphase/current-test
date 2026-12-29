import { createHash } from "node:crypto";
import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateText } from "./text.js";

export class SlackConnector implements SocialConnector {
  readonly platform = "slack";
  constructor(private readonly http: PlatformHttp) {}

  async connect(target: string, credential: string) {
    if (!/^https:\/\/hooks\.slack\.com\/services\/[A-Z0-9]+\/[A-Z0-9]+\/[a-zA-Z0-9_-]+$/.test(credential)) {
      throw new DeliveryError("INVALID_WEBHOOK", false);
    }
    // Incoming webhooks expose no channel lookup. Bind the account to the exact webhook.
    const remoteId = createHash("sha256").update(credential).digest("hex");
    return { name: target, remoteId, credential };
  }

  async publish(destination: Destination, text: string) {
    const value = validateText(this.platform, text);
    const hook = await this.connect(destination.name, destination.credential);
    if (hook.remoteId !== destination.remoteId) throw new DeliveryError("CHANNEL_CHANGED", false);
    await this.http.text(hook.credential, z.string().trim().pipe(z.literal("ok")), {
      publishing: true,
      body: {
        text: value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"),
        mrkdwn: false, unfurl_links: false, unfurl_media: false,
      },
    });
    return { id: null, url: null };
  }
}
