import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateText } from "./text.js";

const api = "https://api.x.com/2";
const user = z.object({ id: z.string().regex(/^\d+$/), username: z.string().regex(/^[a-zA-Z0-9_]+$/) });

export class XConnector implements SocialConnector {
  readonly platform = "x";
  constructor(private readonly http: PlatformHttp) {}

  async connect(_target: string, credential: string) {
    const { data } = await this.http.json(api + "/users/me", z.object({ data: user }), { bearer: credential });
    return { name: data.username, remoteId: data.id, credential };
  }

  async publish(destination: Destination, text: string) {
    const value = validateText(this.platform, text);
    const account = await this.connect("", destination.credential);
    if (account.remoteId !== destination.remoteId) throw new DeliveryError("ACCOUNT_CHANGED", false);
    const { data } = await this.http.json(api + "/tweets", z.object({ data: z.object({ id: z.string().regex(/^\d+$/) }) }), {
      body: { text: value }, bearer: destination.credential, publishing: true,
    });
    return { id: data.id, url: `https://x.com/${account.name}/status/${data.id}` };
  }
}
