/**
 * The unread track of the SEO growth loop: posts Google has not indexed.
 * Each post's URL Inspection state and a few facts from the repository decide
 * the one thing to try. See the seo-growth skill for the routine around it.
 */

export type Coverage =
  | 'indexed'
  | 'crawled'
  | 'discovered'
  | 'unknown'
  | 'other';

/** URL Inspection's `coverageState` text → the states the routine acts on. */
export const coverageOf = (coverageState: string | undefined): Coverage => {
  const s = (coverageState ?? '').toLowerCase();
  if (s.includes('indexed') && !s.includes('not indexed')) return 'indexed';
  if (s.startsWith('crawled')) return 'crawled';
  if (s.startsWith('discovered')) return 'discovered';
  if (s.includes('unknown')) return 'unknown';
  return 'other';
};

/**
 * - link: a related strong post's body links to it (AI opens the PR)
 * - consolidate: overlaps another post; merge with a 301 (Ryota decides)
 * - refresh: crawled and linked, still not indexed; update the body (Ryota)
 * - fix: blocked, redirected, noindex or an error (a technical fault)
 * - wait: too new to judge
 */
export type IndexAction =
  | 'none'
  | 'wait'
  | 'link'
  | 'consolidate'
  | 'refresh'
  | 'fix';

/** Posts younger than this are still being discovered. */
export const MIN_INDEX_AGE_DAYS = 28;
/** Same topic and two shared tags: probably the same search intent. */
export const OVERLAP_SCORE = 4;

export type PostFacts = {
  page: string;
  topic: string;
  tags: readonly string[];
};

/** Same topic = 2 points, each shared tag = 1 point. */
export const overlap = (a: PostFacts, b: PostFacts): number =>
  (a.topic === b.topic ? 2 : 0) +
  a.tags.filter((t) => b.tags.includes(t)).length;

/** The other post closest to `post`, if any shares something with it. */
export const nearest = (
  post: PostFacts,
  others: readonly PostFacts[],
): { page: string; score: number } | undefined => {
  let best: { page: string; score: number } | undefined;
  for (const o of others) {
    if (o.page === post.page) continue;
    const score = overlap(post, o);
    if (score > 0 && (!best || score > best.score))
      best = { page: o.page, score };
  }
  return best;
};

export const indexAction = (f: {
  coverage: Coverage;
  ageDays: number;
  /** Links to the post from other posts' bodies (not lists or related posts). */
  bodyInbound: number;
  nearestScore: number;
}): IndexAction => {
  if (f.coverage === 'indexed') return 'none';
  if (f.coverage === 'other') return 'fix';
  if (f.ageDays < MIN_INDEX_AGE_DAYS) return 'wait';
  if (f.coverage === 'crawled') {
    if (f.nearestScore >= OVERLAP_SCORE) return 'consolidate';
    if (f.bodyInbound > 0) return 'refresh';
  }
  return 'link';
};

/**
 * Indexed posts that should link to `target`, best first: the closest topic,
 * then the most clicks. Only posts that share something with it.
 */
export const linkSources = (
  target: PostFacts,
  indexed: readonly (PostFacts & { clicks: number })[],
  limit = 3,
): (PostFacts & { clicks: number; score: number })[] =>
  indexed
    .filter((p) => p.page !== target.page)
    .map((p) => ({ ...p, score: overlap(target, p) }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || b.clicks - a.clicks)
    .slice(0, limit);

/**
 * `/blog/YYYY/slug/` pages that a post body links to: markdown links and bare
 * link-card URLs, relative or absolute, with or without the trailing slash.
 */
export const bodyLinks = (body: string): string[] =>
  [
    ...body.matchAll(
      /(?<=\]\(|^|\s)(?:https:\/\/www\.funailog\.com)?(\/blog\/\d{4}\/[a-z0-9-]+)(?=[/)#\s]|$)/gm,
    ),
  ].map((m) => `${m[1]}/`);
