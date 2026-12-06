// Suggests JAN codes for AffiliateCard `yahoo={{ jan }}`: searches
// Yahoo!ショッピング for each card title in the posts and lists the JAN codes
// the hits carry, most common first. A human (or an agent) picks the right
// one; nothing is written.
// Usage: bun run find:jan [title...]   (default: every card without a Yahoo JAN)
// Needs YAHOO_CLIENT_ID (.env or `op run --env-file=op.env`).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const YAHOO_URL =
  'https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch';
const BLOG = 'src/content/blog';

const appid = process.env.YAHOO_CLIENT_ID;
if (!appid) throw new Error('YAHOO_CLIENT_ID is not set');

const posts = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return posts(path);
    return entry.name.endsWith('.mdx') ? [path] : [];
  });

// Card titles whose card has no `jan:` yet.
const cardTitles = (): string[] =>
  posts(BLOG).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/<AffiliateCard([\s\S]*?)\/>/g)]
      .filter(([, props]) => !props?.includes('jan:'))
      .flatMap(([, props]) => {
        const title = /title="([^"]+)"/.exec(props ?? '')?.[1];
        return title ? [title] : [];
      }),
  );

type Hit = { name: string; price: number; janCode?: string };

const titles = process.argv.length > 2 ? process.argv.slice(2) : cardTitles();
for (const title of titles) {
  // Drop full-width notes such as （電力モニタ） that hurt the search; ASCII
  // parentheses usually hold a model number, which helps.
  const query = title.replace(/（[^）]*）/g, ' ').trim();
  const url = new URL(YAHOO_URL);
  url.search = new URLSearchParams({
    appid,
    query,
    condition: 'new',
    in_stock: 'true',
    results: '50',
  }).toString();
  const response = await fetch(url);
  if (!response.ok) {
    console.log(`${title}: HTTP ${response.status}`);
    continue;
  }
  const { hits = [] } = (await response.json()) as { hits?: Hit[] };
  const byJan = new Map<string, Hit[]>();
  for (const hit of hits) {
    if (!hit.janCode) continue;
    byJan.set(hit.janCode, [...(byJan.get(hit.janCode) ?? []), hit]);
  }
  console.log(`\n${title}  (query: ${query})`);
  const ranked = [...byJan].sort((a, b) => b[1].length - a[1].length);
  for (const [jan, group] of ranked.slice(0, 3)) {
    const low = Math.min(...group.map((hit) => hit.price));
    console.log(
      `  ${jan}  ${group.length} hits  from ¥${low.toLocaleString('ja-JP')}  ${group[0]?.name.slice(0, 60) ?? ''}`,
    );
  }
  if (!ranked.length) console.log('  (no JAN in the hits)');
  await new Promise((resolve) => setTimeout(resolve, 1100));
}
