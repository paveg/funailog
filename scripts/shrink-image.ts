// Shrinks a post image the way scripts/prep-image.sh does: long edge at most
// 2000px, JPEG quality 80 (mozjpeg), other formats only resized. EXIF
// orientation is applied and metadata is dropped.
// Usage: bun scripts/shrink-image.ts <files...> (rewrites them in place)
import { readFileSync, writeFileSync } from 'node:fs';

import sharp from 'sharp';

const LONG_EDGE = 2000;

export const shrinkImage = async (
  input: Uint8Array,
  extension: string,
): Promise<Uint8Array> => {
  if (extension === 'svg' || extension === 'gif') return input;
  const image = sharp(input).rotate().resize({
    width: LONG_EDGE,
    height: LONG_EDGE,
    fit: 'inside',
    withoutEnlargement: true,
  });
  const output =
    extension === 'jpg'
      ? await image.jpeg({ quality: 80, mozjpeg: true }).toBuffer()
      : await image.toBuffer();
  // Never grow a file that was already small.
  return output.length < input.length ? new Uint8Array(output) : input;
};

if (import.meta.main) {
  for (const file of process.argv.slice(2)) {
    const ext = file.split('.').pop()?.toLowerCase() ?? '';
    const before = readFileSync(file);
    const after = await shrinkImage(before, ext === 'jpeg' ? 'jpg' : ext);
    writeFileSync(file, after);
    console.log(
      `${(before.length / 1024).toFixed(0)}K -> ${(after.length / 1024).toFixed(0)}K  ${file}`,
    );
  }
}
