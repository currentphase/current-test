import { maxImageBytes, MediaError, type MediaQuery, type MediaStore, type PreparedImage } from "./model.js";

export class MediaLibrary {
  constructor(
    private readonly store: MediaStore,
    private readonly images: { prepare(bytes: Buffer): Promise<PreparedImage> },
  ) {}

  async import(owner: string, name: string, bytes: Buffer) {
    if (!bytes.length || bytes.length > maxImageBytes) {
      throw new MediaError("INVALID_SIZE", "Choose an image up to 20 MiB");
    }
    const label = name.trim();
    if (!label || label.length > 255 || /[\x00-\x1f\x7f/\\]/.test(label)) {
      throw new MediaError("INVALID_NAME", "Choose a file with a valid name up to 255 characters");
    }
    const image = await this.images.prepare(bytes);
    return this.store.save(owner, label, bytes, image);
  }

  list(owner: string, query: MediaQuery) {
    const search = query.search?.trim() || undefined;
    const rows = this.store.list(owner, { ...query, search, limit: query.limit + 1 });
    const page = rows.slice(0, query.limit);
    return {
      assets: page.map(row => row.asset),
      thumbnails: Object.fromEntries(page.flatMap(({ asset, thumbnail }) =>
        thumbnail ? [[asset.id, Buffer.from(thumbnail).toString("base64")]] : [])),
      next_before: rows.length > query.limit ? page.at(-1)?.asset.id ?? null : null,
      filters: { search, mime_type: query.mime_type },
    };
  }

  original(owner: string, id: string) {
    return this.store.get(owner, id);
  }

  remove(owner: string, id: string) {
    this.store.remove(owner, id);
  }
}
