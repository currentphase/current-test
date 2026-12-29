import { z } from "zod";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateText } from "./text.js";

const api = "https://api.tumblr.com/v2";
const blog = z.object({
  name: z.string(), title: z.string().optional(), can_post: z.boolean(),
  uuid: z.string().regex(/^t:[a-zA-Z0-9_-]+$/),
});

export class TumblrConnector implements SocialConnector {
  readonly platform = "tumblr";
  constructor(private readonly http: PlatformHttp) {}

  async connect(target: string, credential: string) {
    const name = target.toLowerCase().replace(/\.tumblr\.com$/, "");
    const { response } = await this.http.json(api + "/user/info", z.object({
      response: z.object({ user: z.object({ blogs: z.array(blog) }) }),
    }), { bearer: credential });
    const selected = response.user.blogs.find(item => item.name === name && item.can_post);
    if (!selected) throw new DeliveryError("BLOG_NOT_FOUND", false);
    return { name: selected.title || selected.name, remoteId: selected.uuid, credential };
  }

  async publish(destination: Destination, text: string) {
    const value = validateText(this.platform, text);
    const { response } = await this.http.json(
      `${api}/blog/${encodeURIComponent(destination.remoteId)}/posts`,
      z.object({ response: z.object({ id_string: z.string().optional(), id: z.union([z.int(), z.string()]).optional() }) }),
      { body: { state: "published", content: [{ type: "text", text: value }] }, bearer: destination.credential, publishing: true },
    );
    const id = response.id_string ?? response.id;
    if (!id) throw new DeliveryError("INVALID_RECEIPT", true);
    return { id: String(id), url: null };
  }
}
