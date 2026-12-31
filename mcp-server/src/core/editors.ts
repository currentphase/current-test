import { randomUUID } from "node:crypto";
import type { ComposerInput } from "@current-phase/post-composer";
import { RequestError } from "./model.js";

interface Editor {
  input: ComposerInput;
  revision: number | null;
  expires: number;
}

// HTTP creates a fresh MCP server per request. Keep unsaved editors in this runtime only.
export class Editors {
  private readonly entries = new Map<string, Editor>();

  forOwner(owner: string) {
    const key = (id: string) => JSON.stringify([owner, id]);
    const read = (id: string) => {
      const entry = this.entries.get(key(id));
      if (!entry || entry.expires <= Date.now()) {
        this.entries.delete(key(id));
        throw new RequestError("INVALID_INPUT", "Editor expired. Reopen the post before continuing");
      }
      entry.expires = Date.now() + 3600000;
      return entry;
    };
    const put = (input: ComposerInput, revision: number | null, id: string = randomUUID()) => {
      this.entries.delete(key(id));
      while (this.entries.size >= 128) this.entries.delete(this.entries.keys().next().value!);
      this.entries.set(key(id), { input, revision, expires: Date.now() + 3600000 });
      return id;
    };
    return { read, put };
  }
}
