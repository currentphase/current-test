import { z } from "zod";
import { publishedArticle, publicLink } from "./article.js";
import { DeliveryError, type Destination, type SocialConnector } from "./contracts.js";
import type { PlatformHttp } from "./http.js";
import { validateArticle } from "./text.js";

const api = "https://gql-beta.hashnode.com/";
const publication = z.object({ id: z.string(), title: z.string() });
const page = z.object({
  data: z.object({ me: z.object({
    publications: z.object({
      edges: z.array(z.object({ node: publication })),
      pageInfo: z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullish() }),
    }),
  }) }),
});
const receipt = z.object({
  data: z.object({ publishPost: z.object({ post: publishedArticle.nullish() }).nullish() }).nullish(),
  errors: z.array(z.object({ extensions: z.object({ code: z.string().optional() }).optional() })).optional(),
});
const rejected = new Set(["FORBIDDEN", "UNAUTHENTICATED", "BAD_USER_INPUT"]);

export class HashnodeConnector implements SocialConnector {
  readonly platform = "hashnode";
  constructor(private readonly http: PlatformHttp) {}

  async connect(target: string, credential: string) {
    const query = "query ($after: String) { me { publications(first: 50, after: $after) { edges { node { id title } } pageInfo { hasNextPage endCursor } } } }";
    let after: string | null = null;
    for (let index = 0; index < 10; index++) {
      const result: z.infer<typeof page> = await this.http.json(api, page, { body: { query, variables: { after } }, bearer: credential });
      const { edges, pageInfo } = result.data.me.publications;
      const selected = edges.find(edge => edge.node.id === target);
      if (selected) return { name: selected.node.title, remoteId: selected.node.id, credential };
      if (!pageInfo.hasNextPage || !pageInfo.endCursor) break;
      after = pageInfo.endCursor;
    }
    throw new DeliveryError("PUBLICATION_NOT_FOUND", false);
  }

  async publish(destination: Destination, text: string, title?: string) {
    const article = validateArticle(this.platform, text, title);
    const query = "mutation ($input: PublishPostInput!) { publishPost(input: $input) { post { id url } } }";
    const input = { publicationId: destination.remoteId, title: article.title, contentMarkdown: article.text };
    const result = await this.http.json(api, receipt, { body: { query, variables: { input } }, bearer: destination.credential, publishing: true });
    const post = result.data?.publishPost?.post;
    if (!post) {
      if (result.errors?.some(error => rejected.has(error.extensions?.code ?? ""))) {
        throw new DeliveryError("HASHNODE_REJECTED", false);
      }
      throw new DeliveryError("INVALID_RECEIPT", true);
    }
    return { id: post.id, url: publicLink(post.url) };
  }
}
