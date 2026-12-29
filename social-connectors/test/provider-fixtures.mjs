import assert from "node:assert/strict";

export const secret = "fixture-secret";
const post = { id: "101", url: "https://example.test/article" };
export const input = "Hello **world**";
export const heading = "Release notes";
const ghostKey = "a".repeat(24) + ":" + "b".repeat(64);
const hook = "https://hooks.slack.com/services/T42/B42/fixture";
export const fixtures = {
  x: {
    target: "", lookup: [["https://api.x.com/2/users/me", { data: { id: "99", username: "alice" } }]],
    url: "https://api.x.com/2/tweets", body: { text: input }, result: { data: { id: "101" } },
  },
  slack: {
    target: "#news", credential: hook, lookup: [], url: hook,
    body: { text: input, mrkdwn: false, unfurl_links: false, unfurl_media: false }, result: "ok", id: null,
  },
  wordpress: {
    target: "99", lookup: [["https://public-api.wordpress.com/rest/v1.1/me/sites", { sites: [{ ID: 99, name: "Blog", URL: "https://blog.wordpress.com" }] }]],
    url: "https://public-api.wordpress.com/rest/v1.1/sites/99/posts/new", title: heading,
    body: { title: heading, status: "publish", content: "<p>Hello <strong>world</strong></p>\n" },
    result: { ID: 101, URL: post.url, status: "publish" },
  },
  mastodon: {
    target: "mastodon.social", lookup: [["https://mastodon.social/api/v1/accounts/verify_credentials", { id: "99", username: "alice" }]],
    url: "https://mastodon.social/api/v1/statuses", body: { status: input }, result: post,
  },
  devto: {
    target: "", lookup: [["https://dev.to/api/users/me", { id: 99, username: "alice" }]],
    url: "https://dev.to/api/articles", title: heading,
    body: { article: { title: heading, body_markdown: input, published: true } }, result: { ...post, published: true },
  },
  hashnode: {
    target: "99", lookup: [["https://gql-beta.hashnode.com/", {
      data: { me: { publications: { edges: [{ node: { id: "99", title: "Blog" } }], pageInfo: { hasNextPage: false } } } },
    }]],
    url: "https://gql-beta.hashnode.com/", title: heading,
    check(body) { assert.deepEqual(body.variables.input, { publicationId: "99", title: heading, contentMarkdown: input }); },
    result: { data: { publishPost: { post } } },
  },
  tumblr: {
    target: "alice", lookup: [["https://api.tumblr.com/v2/user/info", { response: { user: { blogs: [{ name: "alice", can_post: true, uuid: "t:99" }] } } }]],
    url: "https://api.tumblr.com/v2/blog/t%3A99/posts", body: { state: "published", content: [{ type: "text", text: input }] },
    result: { response: { id_string: "101" } },
  },
  medium: {
    target: "", lookup: [["https://api.medium.com/v1/me", { data: { id: "99", username: "alice" } }]],
    url: "https://api.medium.com/v1/users/99/posts", title: heading,
    body: { title: heading, content: "# Release notes\n\n" + input, contentFormat: "markdown", publishStatus: "public" },
    result: { data: { ...post, publishStatus: "public" } },
  },
  ghost: {
    target: "https://example.ghost.io", credential: ghostKey, lookup: [
      ["https://example.ghost.io/ghost/api/admin/posts/?limit=1", { posts: [] }],
      ["https://example.ghost.io/ghost/api/admin/site/", { site: { title: "Blog" } }],
    ],
    url: "https://example.ghost.io/ghost/api/admin/posts/?source=html", title: heading,
    body: { posts: [{ title: heading, html: "<p>Hello <strong>world</strong></p>\n", status: "published" }] },
    result: { posts: [{ ...post, status: "published" }] },
  },
};
