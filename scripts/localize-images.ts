// Downloads the microCMS / imgix images that posts embed with Markdown image
// syntax (src/assets/blog/{year}/{slug}/NN.ext) or name as their frontmatter
// heroImage (.../hero.ext) and points the posts at the
// local copies (shrunk like scripts/shrink-image.ts), so astro:assets sizes and encodes them at build time.
// Usage: bun scripts/localize-images.ts [--dry-run] [files...]
import { globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';

import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

import {
  imageExtension,
  isRemoteImage,
  localImageName,
  originalImageUrl,
} from '../src/lib/remote-images';

import { shrinkImage } from './shrink-image';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const files = args.filter((arg) => arg !== '--dry-run');
const targets =
  files.length > 0 ? files : globSync('src/content/blog/**/*.mdx').sort();

const download = async (url: string): Promise<Response> => {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response;
    if (attempt === 3) {
      throw new Error(`${url}: HTTP ${response.status}`);
    }
    await new Promise((done) => setTimeout(done, 1000 * attempt));
  }
};

// Downloads one image, shrinks it and returns its path relative to the post.
const save = async (
  file: string,
  remote: string,
  name: (ext: string) => string,
): Promise<string> => {
  const url = originalImageUrl(remote);
  const response = await download(url);
  const ext = imageExtension(url, response.headers.get('content-type') ?? '');
  if (!ext) throw new Error(`${url}: not an image`);
  const target = `src/assets/${name(ext)}`;
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(
    target,
    await shrinkImage(new Uint8Array(await response.arrayBuffer()), ext),
  );
  return relative(dirname(file), target);
};

let images = 0;
for (const file of targets) {
  const source = readFileSync(file, 'utf8');
  let head = /^---\n[\s\S]*?\n---\n/.exec(source)?.[0] ?? '';
  const body = source.slice(head.length);
  const postId = /src\/content\/blog\/(.+)\.mdx$/.exec(file)?.[1];
  if (!postId) throw new Error(`${file}: not a post`);

  const hero = /^heroImage: *(\S+) *$/m.exec(head)?.[1];
  if (hero && isRemoteImage(hero)) {
    images++;
    if (dryRun) {
      console.log(`${file}: hero ${originalImageUrl(hero)}`);
    } else {
      const path = await save(
        file,
        hero,
        (ext) => `blog/${postId}/hero.${ext}`,
      );
      head = head.replace(`heroImage: ${hero}`, `heroImage: ${path}`);
      writeFileSync(file, head + body);
    }
  }

  const found: { start: number; end: number; url: string }[] = [];
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMdx)
    .parse(body);
  visit(tree, 'image', (node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    if (isRemoteImage(node.url)) found.push({ start, end, url: node.url });
  });
  if (found.length === 0) continue;

  let next = body;
  // Number images in reading order, then edit from the end so offsets hold.
  const named = await Promise.all(
    found.map(async (image, i) => {
      if (dryRun) {
        console.log(`${file}: ${originalImageUrl(image.url)}`);
        return { ...image, path: '' };
      }
      const path = await save(file, image.url, (ext) =>
        localImageName(postId, i + 1, ext),
      );
      return { ...image, path };
    }),
  );
  images += named.length;
  if (dryRun) continue;

  for (const image of named.sort((a, b) => b.start - a.start)) {
    const raw = next.slice(image.start, image.end);
    const replaced = raw.includes(`<${image.url}>`)
      ? raw.replace(`<${image.url}>`, image.path)
      : raw.replace(image.url, image.path);
    if (replaced === raw)
      throw new Error(`${file}: cannot rewrite ${image.url}`);
    next = next.slice(0, image.start) + replaced + next.slice(image.end);
  }
  writeFileSync(file, head + next);
}
console.log(`${dryRun ? 'found' : 'localized'} ${images} image(s)`);
