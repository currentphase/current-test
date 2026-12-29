import assert from "node:assert/strict";
import { test } from "node:test";
import { PostLibrary, libraryResource } from "@current-phase/post-library";

test("the library trims the query and returns excerpts with a lookahead cursor", () => {
  const post = {
    id: "one", account_id: "a", status: "draft", scheduled_at: null, published_at: null,
    content: { platform: "bluesky", text: "😀".repeat(150) },
  };
  const library = new PostLibrary(query => {
    assert.equal(query.search, "draft");
    assert.equal(query.limit, 2);
    return [post, { ...post, id: "two" }];
  }, () => []);
  const page = library.read({ search: " draft ", limit: 1 });
  assert.equal(page.next_before, "one");
  assert.equal(page.posts[0].content.text, "😀".repeat(120) + "…");
  assert.match(libraryResource.uri, /^ui:\/\/current-phase-community\/post-library-[a-f0-9]{12}\.html$/);
});
