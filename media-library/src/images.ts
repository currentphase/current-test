import sharp from "sharp";
import { MediaError, type MediaType, type PreparedImage } from "./model.js";

function format(bytes: Buffer): MediaType {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "image/png";
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  throw new MediaError("UNSUPPORTED_FORMAT", "Choose a JPEG, PNG or WebP image");
}

export class ImageProcessor {
  async prepare(bytes: Buffer): Promise<PreparedImage> {
    const mimeType = format(bytes);
    try {
      const image = sharp(bytes, { limitInputPixels: 25_000_000, failOn: "warning" });
      const { width, height, orientation, pages } = await image.metadata();
      if (!width || !height || (pages ?? 1) !== 1) {
        throw new MediaError("UNSUPPORTED_IMAGE", "Choose a single-frame image");
      }
      const thumbnail = await image.autoOrient()
        .resize({ width: 256, height: 256, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 72 })
        .toBuffer();
      if (thumbnail.length > 64 * 1024) throw new MediaError("PREVIEW_TOO_LARGE", "Image preview exceeds the size limit");
      const rotated = (orientation ?? 1) >= 5;
      return { mimeType, width: rotated ? height : width, height: rotated ? width : height, thumbnail };
    } catch (error) {
      if (error instanceof MediaError) throw error;
      throw new MediaError("INVALID_IMAGE", "The image could not be decoded within the supported size");
    }
  }
}
