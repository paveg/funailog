import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

import { readExif, stripExif } from './image-metadata';

const pixels = () =>
  sharp({
    create: { width: 4, height: 2, channels: 3, background: '#c33' },
  });

const camera = {
  IFD0: { Make: 'Apple', Model: 'iPhone 15 Pro' },
  IFD2: { DateTimeOriginal: '2026:07:11 13:55:57' },
};

describe('readExif', () => {
  it.each(['jpeg', 'png', 'webp'] as const)(
    'finds camera tags and orientation in %s',
    async (format) => {
      const bytes = await pixels()
        .withExif(camera)
        .withMetadata({ orientation: 6 })
        .toFormat(format)
        .toBuffer();
      const { privateTags, orientation } = readExif(new Uint8Array(bytes));
      expect(privateTags).toEqual(
        expect.arrayContaining(['Make', 'Model', 'DateTimeOriginal']),
      );
      expect(orientation).toBe(6);
    },
  );

  it('passes an image without EXIF', async () => {
    const bytes = await pixels().jpeg().toBuffer();
    expect(readExif(new Uint8Array(bytes))).toEqual({
      privateTags: [],
      orientation: 1,
    });
  });

  it('passes EXIF that only describes the image', async () => {
    const bytes = await pixels()
      .withExif({ IFD0: { Software: 'Excalidraw' } })
      .png()
      .toBuffer();
    expect(readExif(new Uint8Array(bytes)).privateTags).toEqual([]);
  });
});

describe('stripExif', () => {
  it.each(['jpeg', 'png'] as const)(
    'removes EXIF from %s and keeps the pixels',
    async (format) => {
      const bytes = new Uint8Array(
        await pixels()
          .withExif({ IFD0: { Make: 'Apple' } })
          .toFormat(format)
          .toBuffer(),
      );
      const stripped = stripExif(bytes)!;
      expect(readExif(stripped).privateTags).toEqual([]);
      expect((await sharp(stripped).metadata()).exif).toBeUndefined();
      const [before, after] = await Promise.all(
        [bytes, stripped].map((b) => sharp(b).raw().toBuffer()),
      );
      expect(after!.equals(before!)).toBe(true);
    },
  );

  it('leaves formats it cannot rewrite alone', async () => {
    const bytes = await pixels().withExif(camera).webp().toBuffer();
    expect(stripExif(new Uint8Array(bytes))).toBeUndefined();
  });
});
