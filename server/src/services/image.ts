/**
 * Image intake: validation, safe re-encoding (strips EXIF), compression and
 * hashing (REQ-SEC-4). Only allowlisted MIME types survive.
 */
import sharp from 'sharp';
import { createHash } from 'node:crypto';

export const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_BYTES = 8_388_608;

export interface ProcessedImage {
  buffer: Buffer;
  mimeType: 'image/jpeg';
  sha256: string;
  width: number;
  height: number;
  sizeBytes: number;
}

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageValidationError';
  }
}

/**
 * Re-encodes to JPEG (which drops all EXIF/GPS metadata), caps dimensions,
 * compresses, and returns a hash of the processed bytes for duplicate checks.
 */
export async function processImage(input: {
  buffer: Buffer;
  mimeType: string;
}): Promise<ProcessedImage> {
  if (!ALLOWED_MIME.has(input.mimeType)) {
    throw new ImageValidationError(`Unsupported image type: ${input.mimeType}`);
  }
  if (input.buffer.length === 0) {
    throw new ImageValidationError('Image file is empty');
  }
  if (input.buffer.length > MAX_BYTES) {
    throw new ImageValidationError('Image exceeds the 8 MB limit');
  }

  let pipeline: sharp.Sharp;
  try {
    pipeline = sharp(input.buffer, { limitInputPixels: 40_000_000 });
    const meta = await pipeline.metadata();
    if (!meta.format || !['jpeg', 'png', 'webp'].includes(meta.format)) {
      throw new ImageValidationError('File content does not match an allowed image format');
    }
  } catch (e) {
    if (e instanceof ImageValidationError) throw e;
    throw new ImageValidationError('File could not be decoded as an image');
  }

  const output = await sharp(input.buffer, { limitInputPixels: 40_000_000 })
    .rotate() // respect EXIF orientation, then drop EXIF entirely
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 78, mozjpeg: true }) // re-encode = EXIF stripped
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: output.data,
    mimeType: 'image/jpeg',
    sha256: createHash('sha256').update(output.data).digest('hex'),
    width: output.info.width,
    height: output.info.height,
    sizeBytes: output.data.length,
  };
}
