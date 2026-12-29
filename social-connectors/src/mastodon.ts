import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateText } from "./text.js";

export class MastodonConnector implements SocialConnector {
  readonly platform = "mastodon";
  constructor(private readonly http: PlatformHttp) {}

  private origin(target: string) {
    const host = target.replace(/^https:\/\//, "").replace(/\/$/, "").toLowerCase();
    const allowed = ["mastodon.social", "mastodon.online", ...(process.env.CP_MASTODON_HOSTS ?? "").split(",")];
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) || !allowed.some(value => value.trim() === host)) {
      throw new DeliveryError("INVALID_INSTANCE", false, "Choose an allowed Mastodon instance");
    }
    return `https://${host}`;
  }

  async connect(target: string, credential: string) {
    const origin = this.origin(target);
    const account = await this.http.json(origin + "/api/v1/accounts/verify_credentials", z.object({
      id: z.string().regex(/^\d+$/), username: z.string().min(1),
    }), { bearer: credential });
    const host = new URL(origin).hostname;
    return { name: `${account.username}@${host}`, remoteId: `${host}:${account.id}`, credential };
  }

  async publish(destination: Destination, text: string) {
    const value = validateText(this.platform, text);
    const host = destination.remoteId.split(":")[0]!;
    const account = await this.connect(host, destination.credential);
    if (account.remoteId !== destination.remoteId) throw new DeliveryError("ACCOUNT_CHANGED", false);
    const response = await this.http.json(this.origin(host) + "/api/v1/statuses", z.object({
      id: z.string().min(1), url: z.string().nullish(),
    }), { body: { status: value }, bearer: destination.credential, publishing: true });
    return { id: response.id, url: response.url ?? null };
  }
}
