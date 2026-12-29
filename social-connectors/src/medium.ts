import { z } from "zod";
import { publishedArticle, publicLink } from "./article.js";
import type { Destination, SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateArticle } from "./text.js";

const api = "https://api.medium.com/v1";

export class MediumConnector implements SocialConnector {
  readonly platform = "medium";
  constructor(private readonly http: PlatformHttp) {}

  async connect(_target: string, credential: string) {
    const { data } = await this.http.json(api + "/me", z.object({
      data: z.object({ id: z.string().min(1), username: z.string() }),
    }), { bearer: credential });
    return { name: data.username, remoteId: data.id, credential };
  }

  async publish(destination: Destination, text: string, title?: string) {
    const article = validateArticle(this.platform, text, title);
    const heading = "# " + article.title.replace(/[\\`*_{}\[\]<>#!|]/g, "\\$&");
    const content = article.text.startsWith(heading + "\n") ? article.text : heading + "\n\n" + article.text;
    const { data } = await this.http.json(
      `${api}/users/${encodeURIComponent(destination.remoteId)}/posts`,
      z.object({ data: publishedArticle.extend({ publishStatus: z.literal("public") }) }),
      {
        body: { title: article.title, content, contentFormat: "markdown", publishStatus: "public" },
        bearer: destination.credential, publishing: true,
      },
    );
    return { id: data.id, url: publicLink(data.url) };
  }
}
