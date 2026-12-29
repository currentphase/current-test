export const mediaTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export type MediaType = typeof mediaTypes[number];

export interface MediaAsset {
  id: string;
  name: string;
  mime_type: MediaType;
  size: number;
  width: number;
  height: number;
  created_at: string;
}

export interface MediaQuery {
  search?: string;
  mime_type?: MediaType;
  before?: string;
  limit: number;
  thumbnails?: boolean;
}

export interface PreparedImage {
  mimeType: MediaType;
  width: number;
  height: number;
  thumbnail: Buffer;
}

export interface MediaStore {
  save(owner: string, name: string, bytes: Buffer, image: PreparedImage): MediaAsset;
  list(owner: string, query: MediaQuery): { asset: MediaAsset; thumbnail?: Uint8Array }[];
  get(owner: string, id: string): { asset: MediaAsset; bytes: Uint8Array };
  remove(owner: string, id: string): void;
}

export class MediaError extends Error {
  constructor(readonly code: string, message: string) { super(message); }
}

export const maxImageBytes = 20 * 1024 * 1024;
