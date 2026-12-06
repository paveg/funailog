/**
 * Finds EXIF tags that say where, when or with what a photo was taken, and
 * strips the EXIF block from JPEG and PNG files without re-encoding them.
 */

export type PrivateTag =
  | 'Make'
  | 'Model'
  | 'DateTime'
  | 'GPS'
  | 'DateTimeOriginal'
  | 'DateTimeDigitized'
  | 'SerialNumber'
  | 'LensModel'
  | 'MakerNote';

const IFD0_TAGS: Record<number, PrivateTag> = {
  0x010f: 'Make',
  0x0110: 'Model',
  0x0132: 'DateTime',
  0x8825: 'GPS',
};
const EXIF_IFD_TAGS: Record<number, PrivateTag> = {
  0x9003: 'DateTimeOriginal',
  0x9004: 'DateTimeDigitized',
  0xa431: 'SerialNumber',
  0xa434: 'LensModel',
  0x927c: 'MakerNote',
};
const EXIF_IFD_POINTER = 0x8769;
const ORIENTATION = 0x0112;

export type ExifSummary = { privateTags: PrivateTag[]; orientation: number };

type Block = { start: number; end: number; tiff: Uint8Array };

const ascii = (bytes: Uint8Array, at: number, length: number) =>
  String.fromCharCode(...bytes.subarray(at, at + length));

const JPEG_EXIF_HEADER = 'Exif\0\0';
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const jpegExifBlocks = (bytes: Uint8Array): Block[] => {
  const blocks: Block[] = [];
  let at = 2;
  while (at + 4 <= bytes.length && bytes[at] === 0xff) {
    const marker = bytes[at + 1]!;
    if (marker === 0xda || marker === 0xd9) break;
    const length = (bytes[at + 2]! << 8) | bytes[at + 3]!;
    const end = at + 2 + length;
    if (marker === 0xe1 && ascii(bytes, at + 4, 6) === JPEG_EXIF_HEADER) {
      blocks.push({ start: at, end, tiff: bytes.subarray(at + 10, end) });
    }
    at = end;
  }
  return blocks;
};

const pngExifBlocks = (bytes: Uint8Array): Block[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const blocks: Block[] = [];
  let at = 8;
  while (at + 12 <= bytes.length) {
    const length = view.getUint32(at);
    const end = at + 12 + length;
    if (ascii(bytes, at + 4, 4) === 'eXIf') {
      blocks.push({
        start: at,
        end,
        tiff: bytes.subarray(at + 8, at + 8 + length),
      });
    }
    at = end;
  }
  return blocks;
};

const webpExifBlocks = (bytes: Uint8Array): Block[] => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const blocks: Block[] = [];
  let at = 12;
  while (at + 8 <= bytes.length) {
    const length = view.getUint32(at + 4, true);
    const end = at + 8 + length + (length % 2);
    if (ascii(bytes, at, 4) === 'EXIF') {
      const payload = bytes.subarray(at + 8, at + 8 + length);
      const offset = ascii(payload, 0, 6) === JPEG_EXIF_HEADER ? 6 : 0;
      blocks.push({ start: at, end, tiff: payload.subarray(offset) });
    }
    at = end;
  }
  return blocks;
};

type Format = 'jpeg' | 'png' | 'webp';

const formatOf = (bytes: Uint8Array): Format | undefined => {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpeg';
  if (PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return 'png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP')
    return 'webp';
  return undefined;
};

const exifBlocks = (bytes: Uint8Array): Block[] => {
  switch (formatOf(bytes)) {
    case 'jpeg':
      return jpegExifBlocks(bytes);
    case 'png':
      return pngExifBlocks(bytes);
    case 'webp':
      return webpExifBlocks(bytes);
    default:
      return [];
  }
};

const readIfd = (tiff: Uint8Array, offset: number) => {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const little = ascii(tiff, 0, 2) === 'II';
  const entries: { tag: number; value: number }[] = [];
  if (offset + 2 > tiff.length) return entries;
  const count = view.getUint16(offset, little);
  for (let i = 0; i < count; i++) {
    const at = offset + 2 + i * 12;
    if (at + 12 > tiff.length) break;
    const type = view.getUint16(at + 2, little);
    const value =
      type === 3
        ? view.getUint16(at + 8, little)
        : view.getUint32(at + 8, little);
    entries.push({ tag: view.getUint16(at, little), value });
  }
  return entries;
};

const summarizeTiff = (tiff: Uint8Array): ExifSummary => {
  const summary: ExifSummary = { privateTags: [], orientation: 1 };
  if (tiff.length < 8) return summary;
  const little = ascii(tiff, 0, 2) === 'II';
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  for (const { tag, value } of readIfd(tiff, view.getUint32(4, little))) {
    const name = IFD0_TAGS[tag];
    if (name) summary.privateTags.push(name);
    if (tag === ORIENTATION) summary.orientation = value;
    if (tag === EXIF_IFD_POINTER) {
      for (const entry of readIfd(tiff, value)) {
        const inner = EXIF_IFD_TAGS[entry.tag];
        if (inner) summary.privateTags.push(inner);
      }
    }
  }
  return summary;
};

/** Every EXIF block's private tags, merged; orientation 1 when there is none. */
export const readExif = (bytes: Uint8Array): ExifSummary => {
  const summaries = exifBlocks(bytes).map((block) => summarizeTiff(block.tiff));
  return {
    privateTags: [...new Set(summaries.flatMap((s) => s.privateTags))],
    orientation: summaries.find((s) => s.orientation !== 1)?.orientation ?? 1,
  };
};

/**
 * Drops every EXIF block from a JPEG or PNG and leaves the pixels untouched.
 * Returns undefined for other formats.
 */
export const stripExif = (bytes: Uint8Array): Uint8Array | undefined => {
  const format = formatOf(bytes);
  if (format !== 'jpeg' && format !== 'png') return undefined;
  const blocks = exifBlocks(bytes);
  if (blocks.length === 0) return bytes;
  const parts: Uint8Array[] = [];
  let at = 0;
  for (const { start, end } of blocks) {
    parts.push(bytes.subarray(at, start));
    at = end;
  }
  parts.push(bytes.subarray(at));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};
