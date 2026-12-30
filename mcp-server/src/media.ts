import { builtin, localIdentity } from "./oauth/owner.js";
import { constants } from "node:fs";
import { link, mkdtemp, open, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { maxImageBytes, MediaError } from "@current-phase/media-library/server";
import { ownerForSubject } from "./auth.js";
import { openBackend } from "@current-phase/self-hosted-backend";

async function readImage(path: string) {
  const file = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || !stat.size || stat.size > maxImageBytes) {
      throw new MediaError("INVALID_SIZE", "Choose a regular image file up to 20 MiB");
    }
    const chunks: Buffer[] = [];
    for await (const chunk of file.createReadStream({ end: maxImageBytes, autoClose: false })) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks);
  } finally {
    await file.close();
  }
}

async function exportImage(path: string, bytes: Uint8Array) {
  const target = resolve(path);
  const directory = await mkdtemp(join(dirname(target), ".cp-media-"));
  const staging = join(directory, "image");
  try {
    await writeFile(staging, bytes, { flag: "wx", mode: 0o600 });
    await link(staging, target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new MediaError("FILE_EXISTS", "Choose an output path that does not exist");
    }
    throw error;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const [action, value, target] = args;
  const subject = process.env.CP_OIDC_SUBJECT;
  if (!builtin() && process.env.CP_CONTAINER === "1" && !subject?.trim()) throw new Error("Missing CP_OIDC_SUBJECT");
  const owner = builtin() ? localIdentity().owner : subject ? ownerForSubject(subject) : "local";
  process.umask(0o077);
  const runtime = openBackend();
  try {
    if (action === "import" && value && args.length === 2) {
      const asset = await runtime.media.import(owner, basename(value), await readImage(value));
      console.log(JSON.stringify(asset, null, 2));
      return;
    }
    if (action === "list" && args.length <= 2) {
      const { thumbnails: _thumbnails, ...page } = runtime.media.list(owner, { limit: 50, before: value });
      console.log(JSON.stringify(page, null, 2));
      return;
    }
    if (action === "export" && value && target && args.length === 3) {
      await exportImage(target, runtime.media.original(owner, value).bytes);
      console.log("Image exported");
      return;
    }
    if (action === "remove" && value && target === "--confirm" && args.length === 3) {
      runtime.media.remove(owner, value);
      console.log("Image removed");
      return;
    }
    throw new MediaError("USAGE", "Use import FILE, list [CURSOR], export ID FILE or remove ID --confirm");
  } finally {
    runtime.close();
  }
}

main().catch(error => {
  console.error(error instanceof MediaError ? error.message : "Media operation failed. Check file access and paths");
  process.exitCode = 1;
});
