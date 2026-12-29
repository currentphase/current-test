import { test } from "node:test";
import assert from "node:assert/strict";
import { compareDestinations } from "@current-phase/multi-platform-preview";

test("covers every platform and applies shared text and title limits", () => {
  const views = compareDestinations({ accounts: [], text: "界".repeat(150), title: "" });
  assert.equal(views.length, 12);
  assert.deepEqual(views.find(item => item.platform === "x").issues, ["Text too long"]);
  assert.deepEqual(views.find(item => item.platform === "bluesky").issues, []);
  assert.deepEqual(views.find(item => item.platform === "ghost").issues, ["Add a title"]);
  assert.equal(views.find(item => item.platform === "ghost").title, "");
});

test("uses a chosen or unambiguous account without assigning a destination", () => {
  const accounts = [
    { id: "x1", platform: "x", name: "One" },
    { id: "x2", platform: "x", name: "Two" },
    { id: "g1", platform: "ghost", name: "Blog" },
  ];
  const input = { accounts, accountId: "x2", text: "  <strong>Text</strong>  ", title: "Headline" };
  const views = compareDestinations(input);
  assert.equal(views.find(item => item.platform === "x").accountName, "Two");
  assert.equal(views.find(item => item.platform === "x").title, "");
  assert.equal(views.find(item => item.platform === "ghost").accountName, "Blog");
  assert.equal(views.find(item => item.platform === "ghost").title, "Headline");
  assert.equal(views.find(item => item.platform === "ghost").text, "<strong>Text</strong>");
  assert.equal(compareDestinations({ ...input, accountId: undefined })[0].accountName, "X");
});
