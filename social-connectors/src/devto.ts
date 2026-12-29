import { z } from "zod";
import { identifier, publishedArticle, publicLink } from "./article.js";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateArticle } from "./text.js";

const api = "https://dev.to/api";

export class DevToConnector implements SocialConnector {
  readonly platform = "devto";
  constructor(private readonly http: PlatformHttp) {}

  async connect(_target: string, credential: string) {
    const user = await this.http.json(api + "/users/me", z.object({ id: identifier, username: z.string() }), {
      headers: { "api-key": credential },
    });
    return { name: user.username, remoteId: user.id, credential };
  }

  async publish(destination: Destination, text: string, title?: string) {
    const article = validateArticle(this.platform, text, title);
    const account = await this.connect("", destination.credential);
    if (account.remoteId !== destination.remoteId) throw new DeliveryError("ACCOUNT_CHANGED", false);
    const post = await this.http.json(api + "/articles", publishedArticle.extend({ published: z.boolean().optional() }), {
      headers: { "api-key": destination.credential },
      body: { article: { title: article.title, body_markdown: article.text, published: true } },
      publishing: true,
    });
    if (post.published === false) throw new DeliveryError("NOT_PUBLISHED", false);
    return { id: post.id, url: publicLink(post.url) };
  }
}
