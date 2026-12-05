#!/usr/bin/env bun
/**
 * SEO contract check.
 *
 *   bun scripts/seo-contract.ts extract <dist> <out.json>
 *   bun scripts/seo-contract.ts diff <base.json> <head.json>
 *
 * extract reads URLs, canonical, OG, RSS, sitemap and _redirects from a build.
 * diff compares the main and PR snapshots and fails when output other sites depend on breaks.
 * List intended changes in seo-contract.allow.json.
 */
import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join, relative } from 'node:path';

import {
  diffSnapshots,
  extractFeedGuids,
  extractPage,
  extractSitemapUrls,
  pagePath,
  parseRedirects,
  type Allowance,
  type Snapshot,
} from '../src/lib/seo-contract';

const ALLOW_FILE = 'seo-contract.allow.json';

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });

const read = (path: string): string =>
  existsSync(path) ? readFileSync(path, 'utf-8') : '';

const extract = (dist: string): Snapshot => {
  const files = walk(dist).map((file) =>
    relative(dist, file).split('\\').join('/'),
  );
  const snapshot: Snapshot = {
    pages: {},
    feedGuids: extractFeedGuids(read(join(dist, 'rss.xml'))),
    sitemapUrls: files
      .filter((file) => /^sitemap-\d+\.xml$/.test(file))
      .flatMap((file) => extractSitemapUrls(read(join(dist, file)))),
    redirects: parseRedirects(read(join(dist, '_redirects'))),
    files: files
      .filter((file) => !file.endsWith('.html') && !file.startsWith('_astro/'))
      .map((file) => `/${file}`)
      .sort(),
  };
  for (const file of files.filter((f) => f.endsWith('.html')).sort()) {
    snapshot.pages[pagePath(file)] = extractPage(read(join(dist, file)));
  }
  return snapshot;
};

const [command, first, second] = process.argv.slice(2);

if (command === 'extract' && first && second) {
  const snapshot = extract(first);
  writeFileSync(second, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(
    `${Object.keys(snapshot.pages).length} pages, ${snapshot.feedGuids.length} feed items, ` +
      `${snapshot.sitemapUrls.length} sitemap URLs, ${Object.keys(snapshot.redirects).length} redirects`,
  );
} else if (command === 'diff' && first && second) {
  const base = JSON.parse(readFileSync(first, 'utf-8')) as Snapshot;
  const head = JSON.parse(readFileSync(second, 'utf-8')) as Snapshot;
  const allow = existsSync(ALLOW_FILE)
    ? (JSON.parse(readFileSync(ALLOW_FILE, 'utf-8')) as Allowance)
    : {};
  const { errors, warnings } = diffSnapshots(base, head, allow);
  const lines = [
    `## SEO contract: ${errors.length} errors, ${warnings.length} warnings`,
    ...errors.map((e) => `- ❌ ${e}`),
    ...warnings.map((w) => `- ⚠️ ${w}`),
  ];
  console.log(lines.join('\n'));
  if (process.env['GITHUB_STEP_SUMMARY']) {
    appendFileSync(process.env['GITHUB_STEP_SUMMARY'], `${lines.join('\n')}\n`);
  }
  if (errors.length > 0) {
    console.error(`\nIf a change is intended, list it in ${ALLOW_FILE}.`);
    process.exit(1);
  }
} else {
  console.error(
    'usage: seo-contract.ts extract <dist> <out.json> | diff <base.json> <head.json>',
  );
  process.exit(2);
}
