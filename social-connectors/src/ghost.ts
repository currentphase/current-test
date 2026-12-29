import { SignJWT } from "jose";
import { z } from "zod";
import { articleHtml, publishedArticle, publicLink } from "./article.js";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateArticle } from "./text.js";

function adminUrl(target: string) {
  const url = URL.parse(target);
  if (!url || url.protocol !== "https:" || !/^[a-z0-9-]+\.ghost\.io$/.test(url.hostname) ||
      url.username || url.password || url.port || url.search || url.hash ||
      !["/", "/ghost/api/admin", "/ghost/api/admin/"].includes(url.pathname)) {
    throw new DeliveryError("INVALID_SITE", false, "Use a Ghost(Pro) Admin URL");
  }
  return url.origin + "/ghost/api/admin/";
}

async function headers(credential: string) {
  if (!/^[a-f0-9]{24}:[a-f0-9]{64}$/i.test(credential)) throw new DeliveryError("INVALID_ADMIN_KEY", false);
  const [id, secret] = credential.split(":");
  const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256", kid: id, typ: "JWT" })
    .setIssuedAt().setExpirationTime("5m").setAudience("/admin/").sign(Buffer.from(secret!, "hex"));
  return { Authorization: "Ghost " + token, "Accept-Version": "v5.0" };
}

export class GhostConnector implements SocialConnector {
  readonly platform = "ghost";
  constructor(private readonly http: PlatformHttp) {}

  async connect(target: string, credential: string) {
    const api = adminUrl(target);
    const auth = await headers(credential);
    await this.http.json(api + "posts/?limit=1", z.object({ posts: z.array(z.object({ id: z.string() })) }), { headers: auth });
    const { site } = await this.http.json(api + "site/", z.object({ site: z.object({ title: z.string() }) }), { headers: auth });
    return { name: site.title, remoteId: new URL(api).hostname, credential };
  }

  async publish(destination: Destination, text: string, title?: string) {
    const article = validateArticle(this.platform, text, title);
    const api = adminUrl("https://" + destination.remoteId);
    const { posts } = await this.http.json(api + "posts/?source=html", z.object({
      posts: z.array(publishedArticle.extend({ status: z.literal("published") })).length(1),
    }), {
      headers: await headers(destination.credential), publishing: true,
      body: { posts: [{ title: article.title, html: articleHtml(article.text), status: "published" }] },
    });
    return { id: posts[0]!.id, url: publicLink(posts[0]!.url) };
  }
}
