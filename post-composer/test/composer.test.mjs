import assert from "node:assert/strict";
import { test } from "node:test";
import { PostComposer, composerResource } from "@current-phase/post-composer";

const accounts = [
  { id: "one", platform: "bluesky", name: "alice.bsky.social" },
  { id: "two", platform: "telegram", name: "News" },
];
const draft = {
  id: "post", account_id: "one", status: "draft", revision: 3,
  content: { platform: "bluesky", text: "Original" },
};

function fixture(post = draft) {
  const writes = [];
  const reader = {
    listAccounts: owner => owner === "alice" ? accounts : [],
    account: (owner, id) => reader.listAccounts(owner).find(account => account.id === id),
  };
  const drafts = {
    get(owner, id) {
      assert.equal(owner, "alice");
      assert.equal(id, post.id);
      return post;
    },
    create: (...args) => writes.push(args),
    edit: (...args) => writes.push(args),
  };
  return { composer: new PostComposer("alice", reader, drafts), writes };
}

test("a new post requires a destination choice when multiple accounts match", () => {
  const { composer, writes } = fixture();
  assert.equal(composer.open({}).account_id, null);
  assert.equal(composer.open({ content: { platform: "telegram", text: "Hello" } }).account_id, "two");
  assert.throws(() => composer.open({ content: { platform: "discord", text: "Hello" } }), { code: "ACCOUNT_NOT_FOUND" });
  assert.equal(writes.length, 0);
});

test("staging changes preserves the saved version and destination", () => {
  const { composer, writes } = fixture();
  const staged = composer.open({ post_id: draft.id, content: { text: "Proposed" } });
  assert.equal(staged.text, "Proposed");
  assert.equal(staged.saved_text, "Original");
  assert.equal(staged.expected_revision, 3);
  assert.throws(() => composer.open({ post_id: draft.id, account_id: "two" }), { code: "ACCOUNT_MISMATCH" });
  assert.equal(writes.length, 0);
});

test("only editable drafts open and invalid text never reaches storage", () => {
  const { composer, writes } = fixture({ ...draft, status: "queued" });
  assert.throws(() => composer.open({ post_id: draft.id }), { code: "POST_CONFLICT" });
  const input = { account_id: "one", idempotency_key: "a", content: { platform: "telegram", text: "Hello" } };
  assert.throws(() => composer.create(input), { code: "PLATFORM_MISMATCH" });
  assert.throws(() => composer.edit(draft.id, 3, { platform: "bluesky", text: "👩‍💻".repeat(300) }), { code: "TEXT_LIMIT" });
  assert.equal(writes.length, 0);
});

test("the widget is self-contained and has a content-addressed MCP resource", () => {
  assert.match(composerResource.uri, /^ui:\/\/current-phase-community\/post-composer-[a-f0-9]{12}\.html$/);
  assert.doesNotMatch(composerResource.text, /(?:src|href)="https?:|assets\/[a-z-]+\.(?:svg|woff2)/);
  assert.match(composerResource.text, /data:font\/woff2;base64,/);
});
