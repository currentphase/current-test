import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import { validateText } from "./text.js";
import type { PlatformHttp } from "./http.js";

// Bluesky hosts may include a region between the server name and host.bsky.network.
const hostedPds = /^https:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)?\.host\.bsky\.network|bsky\.social)$/;

const sessionSchema = z.object({
  accessJwt: z.string().min(1),
  did: z.string().regex(/^did:(plc|web):[a-zA-Z0-9.:-]+$/),
  handle: z.string(),
  didDoc: z.object({
    service: z.array(z.object({ id: z.string(), type: z.string(), serviceEndpoint: z.string() })),
  }).optional(),
});

export class BlueskyConnector implements SocialConnector {
  readonly platform = "bluesky";

  constructor(private readonly http: PlatformHttp) {}

  private async session(identifier: string, password: string) {
    const session = await this.http.json("https://bsky.social/xrpc/com.atproto.server.createSession", sessionSchema, {
      body: { identifier, password },
    });
    const pds = session.didDoc?.service.find(service =>
      service.type === "AtprotoPersonalDataServer" &&
      (service.id === "#atproto_pds" || service.id === `${session.did}#atproto_pds`),
    );
    const endpoint = pds?.serviceEndpoint;
    if (!endpoint || !hostedPds.test(endpoint)) {
      throw new DeliveryError("UNSUPPORTED_PDS", false);
    }
    return { ...session, endpoint };
  }

  async connect(target: string, credential: string) {
    const session = await this.session(target.replace(/^@/, ""), credential);
    return { name: session.handle, remoteId: session.did, credential };
  }

  async publish(destination: Destination, text: string) {
    text = validateText(this.platform, text);
    const session = await this.session(destination.remoteId, destination.credential);
    if (session.did !== destination.remoteId) throw new DeliveryError("ACCOUNT_CHANGED", false);
    const collection = "app.bsky.feed.post";
    const result = await this.http.json(
      `${session.endpoint}/xrpc/com.atproto.repo.createRecord`,
      z.object({ uri: z.string() }),
      {
        bearer: session.accessJwt,
        publishing: true,
        body: {
          repo: session.did,
          collection,
          record: { $type: collection, text, createdAt: new Date().toISOString() },
        },
      },
    );
    const prefix = `at://${session.did}/${collection}/`;
    const key = result.uri.slice(prefix.length);
    if (!result.uri.startsWith(prefix) || !/^[a-zA-Z0-9_-]+$/.test(key)) {
      throw new DeliveryError("INVALID_RECEIPT", true);
    }
    return { id: result.uri, url: `https://bsky.app/profile/${session.did}/post/${key}` };
  }
}
