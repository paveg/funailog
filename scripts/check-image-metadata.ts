#!/usr/bin/env bun
// Fails when a committed image still says where, when or with what it was
// taken (EXIF GPS, camera, dates). `--fix` strips EXIF from JPEG and PNG
// without re-encoding. The repository is public, so this runs in CI.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

import { readExif, stripExif } from '../src/lib/image-metadata';

const fix = process.argv.includes('--fix');
const files = execFileSync('git', [
  'ls-files',
  '--cached',
  '--others',
  '--exclude-standard',
  '--',
  'src/*.jpg',
  'src/*.jpeg',
  'src/*.png',
  'src/*.webp',
  'public/*.jpg',
  'public/*.jpeg',
  'public/*.png',
  'public/*.webp',
])
  .toString()
  .split('\n')
  .filter(Boolean);

const problems: string[] = [];
for (const file of files) {
  const bytes = new Uint8Array(readFileSync(file));
  const { privateTags, orientation } = readExif(bytes);
  if (privateTags.length === 0) continue;
  const stripped = orientation === 1 ? stripExif(bytes) : undefined;
  if (fix && stripped) {
    writeFileSync(file, stripped);
    console.log(`stripped EXIF: ${file}`);
    continue;
  }
  const how =
    orientation !== 1
      ? 'bun scripts/shrink-image.ts (it bakes the rotation in)'
      : stripped
        ? 'bun run fix:images'
        : 're-export it without metadata';
  problems.push(`${file}: EXIF ${privateTags.join(', ')} (${how})`);
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${files.length} images carry no camera, date or GPS EXIF.`);
