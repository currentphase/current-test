import assert from "node:assert/strict";
import { test } from "node:test";
import { PublicationWorker } from "@current-phase/publishing-engine";
import { DeliveryError } from "@current-phase/social-connectors";

const job = {
  owner: "owner", id: "post", account_id: "one", revision: 3,
  content: { platform: "ghost", text: "Article", title: "Headline" },
};

function fixture(publish) {
  const claims = [];
  const completed = [];
  const failures = [];
  const destination = { remoteId: "example.ghost.io", credential: "local-fixture", name: "Blog" };
  const queue = {
    claim(now) {
      claims.push(now);
      return claims.length === 1 ? job : null;
    },
    complete: (...args) => completed.push(args),
    fail: (...args) => failures.push(args),
    recoverInterrupted() {},
  };
  const worker = new PublicationWorker(queue, {
    destination(owner, id) {
      assert.deepEqual([owner, id], ["owner", "one"]);
      return destination;
    },
  }, new Map([["ghost", { publish: (account, text, title) => {
    assert.equal(account, destination);
    assert.deepEqual([text, title], ["Article", "Headline"]);
    return publish();
  } }]]));
  return { worker, queue, claims, completed, failures };
}

test("shutdown waits for the current send to record its receipt and stops claiming", async () => {
  const pending = Promise.withResolvers();
  const controller = new AbortController();
  const { worker, claims, completed, failures } = fixture(() => pending.promise);
  const running = worker.run(controller.signal);
  controller.abort();
  assert.equal(claims.length, 1);
  assert.deepEqual(completed, []);
  const receipt = { id: "external", url: null };
  pending.resolve(receipt);
  await running;
  assert.equal(claims.length, 1);
  assert.deepEqual(completed, [[job, receipt]]);
  assert.deepEqual(failures, []);
});

test("an ambiguous delivery is recorded separately from a provider rejection", async () => {
  for (const [uncertain, status] of [[true, "uncertain"], [false, "failed"]]) {
    const { worker, failures, completed } = fixture(() => { throw new DeliveryError("FIXTURE", uncertain); });
    assert.equal(await worker.deliverNext(), true);
    assert.equal(await worker.deliverNext(), false);
    assert.deepEqual(failures, [[job, status, "FIXTURE"]]);
    assert.deepEqual(completed, []);
  }
});

test("a database error after sending is propagated without converting it to a provider rejection", async () => {
  const { worker, queue, failures } = fixture(async () => ({ id: null, url: null }));
  queue.complete = () => { throw new Error("storage unavailable"); };
  await assert.rejects(worker.deliverNext(), /storage unavailable/);
  assert.deepEqual(failures, []);
});
