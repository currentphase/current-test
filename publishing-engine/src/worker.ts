import { setTimeout as delay } from "node:timers/promises";
import { DeliveryError, type Platform, type SocialConnector } from "@current-phase/social-connectors";
import type { DeliveryQueue, DestinationReader } from "./contracts.js";

const idleDelay = 1000;
const interruptedAfter = 300_000;

export class PublicationWorker {
  constructor(
    private readonly queue: DeliveryQueue,
    private readonly accounts: DestinationReader,
    private readonly connectors: ReadonlyMap<Platform, Pick<SocialConnector, "publish">>,
  ) {}

  async deliverNext(now = new Date()): Promise<boolean> {
    const delivery = this.queue.claim(now);
    if (!delivery) return false;

    const { content, owner } = delivery;
    const connector = this.connectors.get(content.platform);
    if (!connector) {
      this.queue.fail(delivery, "failed", "CONNECTOR_UNAVAILABLE");
      return true;
    }

    let destination;
    try {
      destination = this.accounts.destination(owner, delivery.account_id);
    } catch {
      this.queue.fail(delivery, "failed", "ACCOUNT_UNAVAILABLE");
      return true;
    }

    let receipt;
    try {
      receipt = await connector.publish(destination, content.text, content.title);
    } catch (error) {
      // A timeout or an unreadable receipt can follow a successful external write.
      // Never send the same post again simply because the response was lost.
      const failure = error instanceof DeliveryError ? error : new DeliveryError("DELIVERY_UNKNOWN", true);
      this.queue.fail(delivery, failure.uncertain ? "uncertain" : "failed", failure.code);
      return true;
    }
    this.queue.complete(delivery, receipt);
    return true;
  }

  async run(signal: AbortSignal) {
    while (!signal.aborted) {
      const now = new Date();
      this.queue.recoverInterrupted(new Date(now.getTime() - interruptedAfter));
      if (await this.deliverNext(now)) continue;
      try {
        await delay(idleDelay, undefined, { signal });
      } catch (error) {
        if (!signal.aborted) throw error;
      }
    }
  }
}
