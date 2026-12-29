import { z } from "zod";
import { articleHtml, identifier, publicLink } from "./article.js";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateArticle } from "./text.js";

const api = "https://public-api.wordpress.com/rest/v1.1";
const site = z.object({
  ID: identifier, name: z.string(), URL: z.string(),
  capabilities: z.object({ publish_posts: z.boolean().optional() }).optional(),
});

export class WordPressConnector implements SocialConnector {
  readonly platform = "wordpress";
  constructor(private readonly http: PlatformHttp) {}

  async connect(target: string, credential: string) {
    const { sites } = await this.http.json(api + "/me/sites", z.object({ sites: z.array(site) }), { bearer: credential });
    const selected = sites.find(item => item.ID === target && item.capabilities?.publish_posts !== false);
    if (!selected) throw new DeliveryError("SITE_NOT_FOUND", false);
    return { name: selected.name || selected.URL, remoteId: selected.ID, credential };
  }

  async publish(destination: Destination, text: string, title?: string) {
    const article = validateArticle(this.platform, text, title);
    const post = await this.http.json(
      `${api}/sites/${encodeURIComponent(destination.remoteId)}/posts/new`,
      z.object({ ID: identifier, URL: z.string().optional(), status: z.string() }),
      {
        bearer: destination.credential, publishing: true,
        body: { title: article.title, content: articleHtml(article.text), status: "publish" },
      },
    );
    if (post.status !== "publish") throw new DeliveryError("NOT_PUBLISHED", false);
    return { id: post.ID, url: publicLink(post.URL) };
  }
}
