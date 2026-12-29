import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { Destination, Platform } from "@current-phase/social-connectors";
import { AccountError } from "./contracts.js";

export class CredentialVault {
  constructor(private readonly key: Buffer) {
    if (key.length !== 32) throw new AccountError("INVALID_KEY", "Expected a 32-byte credentials key");
  }

  seal(owner: string, id: string, platform: Platform, destination: Destination) {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, nonce);
    cipher.setAAD(Buffer.from(JSON.stringify([owner, id, platform])));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(destination)), cipher.final()]);
    return Buffer.concat([nonce, cipher.getAuthTag(), encrypted]);
  }

  open(owner: string, id: string, platform: Platform, credentials: Uint8Array): Destination {
    try {
      const cipher = createDecipheriv("aes-256-gcm", this.key, credentials.subarray(0, 12));
      cipher.setAAD(Buffer.from(JSON.stringify([owner, id, platform])));
      cipher.setAuthTag(credentials.subarray(12, 28));
      const data = Buffer.concat([cipher.update(credentials.subarray(28)), cipher.final()]);
      return JSON.parse(data.toString("utf8")) as Destination;
    } catch {
      throw new AccountError("INVALID_CREDENTIALS", "Account credentials could not be verified");
    }
  }
}
