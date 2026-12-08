/**
 * The reach track of the SEO growth loop: posts Google indexes but rarely
 * shows. Internal links first; once a link was tried, retarget the title and
 * description. Judged by impressions, not clicks. See the seo-growth skill.
 */
import type { GrowthEntry, Totals, Verdict } from './seo-growth';

/** The reach track looks at this many days of impressions. */
export const REACH_WINDOW_DAYS = 90;
/** Fewer impressions than this in the reach window: a low-reach post. */
export const MAX_REACH_IMPRESSIONS = 50;
/** Impressions over or under the expected count that make a verdict. */
export const MIN_REACH_GAIN = 20;

/**
 * - link: no other post's body links to it, or no link was tried yet
 * - retarget: a link was tried; rewrite title/description for a query people search
 */
export type ReachAction = 'link' | 'retarget';

export const reachAction = (f: {
  /** Links to the post from other posts' bodies. */
  bodyInbound: number;
  /** A reach change of the internal-link kind was already judged for it. */
  linkTried: boolean;
}): ReachAction => (f.bodyInbound === 0 && !f.linkTried ? 'link' : 'retarget');

/** A growth-log `change` of an internal link starts with this. */
export const LINK_CHANGE = 'internal link:';

export const linkTried = (page: string, log: readonly GrowthEntry[]) =>
  log.some(
    (e) => e.page === page && e.result && e.change.startsWith(LINK_CHANGE),
  );

/**
 * Low-reach posts, the most impressions first: those are closest to being seen
 * and have the most queries to retarget with. A post with an open change is
 * left out.
 */
export const rankLowReach = <P extends { page: string; impressions: number }>(
  posts: readonly P[],
  log: readonly GrowthEntry[],
): P[] => {
  const open = new Set(log.filter((e) => !e.result).map((e) => e.page));
  return posts
    .filter((p) => p.impressions < MAX_REACH_IMPRESSIONS && !open.has(p.page))
    .toSorted((a, b) => b.impressions - a.impressions);
};

/**
 * The page's impressions after the change against the count its "before"
 * impressions predict once the site's own swing is applied. +1 keeps a site
 * with no impressions finite.
 */
export const judgeReach = (
  page: { before: Totals; after: Totals },
  site: { before: Totals; after: Totals },
): { verdict: Verdict; gain: number } => {
  const siteGrowth =
    (site.after.impressions + 1) / (site.before.impressions + 1);
  const gain = Math.round(
    page.after.impressions - page.before.impressions * siteGrowth,
  );
  if (gain >= MIN_REACH_GAIN) return { verdict: 'better', gain };
  if (gain <= -MIN_REACH_GAIN) return { verdict: 'worse', gain };
  return { verdict: 'flat', gain };
};
