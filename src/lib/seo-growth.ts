/**
 * The SEO growth loop: rank pages by the clicks they miss for their search
 * position, and judge a change 28 days after it went live. See the seo-growth
 * skill (.claude/skills/seo-growth) for the routine around it.
 */

export type PageStats = {
  page: string;
  clicks: number;
  impressions: number;
  /** Impression-weighted average position, 1 = top. */
  position: number;
};

export type Verdict = 'better' | 'worse' | 'flat' | 'insufficient';

export type GrowthEntry = {
  /** Unique, e.g. "2026-12-u4025qw-title"; git finds the commit that added it. */
  id: string;
  page: string;
  change: string;
  hypothesis: string;
  /**
   * What the verdict measures. Omitted: clicks against the site (`judge`).
   * `index`: whether Google indexes the page (the unread track, seo-index.ts).
   * `reach`: the page's impressions (the low-reach track, seo-reach.ts).
   */
  metric?: 'index' | 'reach';
  /** `ratio` only for clicks, `gain` only for reach. */
  result?: {
    evaluated: string;
    verdict: Verdict;
    ratio?: number;
    gain?: number;
  };
};

export type Track = 'click' | 'index' | 'reach';
const TRACKS: readonly Track[] = ['click', 'index', 'reach'];
const trackOf = (e: GrowthEntry): Track => e.metric ?? 'click';

/**
 * The tracks in the order this week tries them: the one after the newest
 * entry's track first, so the three take turns. An empty log starts with clicks.
 */
export const trackOrder = (log: readonly GrowthEntry[]): Track[] => {
  const last = log.at(-1);
  const start = last ? (TRACKS.indexOf(trackOf(last)) + 1) % TRACKS.length : 0;
  return TRACKS.map((_, i) => TRACKS[(start + i) % TRACKS.length]!);
};

/** An index change is judged once 28 days have passed since it went live. */
export const isIndexDue = (liveSince: string, today: string) =>
  daysBetween(liveSince, today) >= WINDOW_DAYS;

/** Indexed now: better. Still not indexed: flat (the change did not help). */
export const judgeIndex = (indexed: boolean): Verdict =>
  indexed ? 'better' : 'flat';

export const WINDOW_DAYS = 28;
/** Days from going live until the "after" window starts (recrawl). */
export const SETTLE_DAYS = 3;
/** Search Console data arrives about this many days late. */
export const DATA_LAG_DAYS = 3;
/** Fewer impressions than this in either window: no verdict. */
export const MIN_IMPRESSIONS = 100;
/** Posts younger than this are still settling and are not ranked. */
export const MIN_POST_AGE_DAYS = 60;
const BETTER = 1.1;
/** Fewer missed clicks than this per 28 days is noise, not a candidate. */
export const MIN_MISSED_CLICKS = 5;

const DAY = 86_400_000;
const toDay = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;
const fromDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) =>
  fromDay(toDay(date) + days);
export const daysBetween = (from: string, to: string) =>
  toDay(to) - toDay(from);

export type Window = { start: string; end: string };

/** The last full window of data available on `today`, and the one before it. */
export const recentWindows = (today: string) => {
  const end = addDays(today, -DATA_LAG_DAYS);
  const current = { start: addDays(end, -(WINDOW_DAYS - 1)), end };
  const previous = {
    start: addDays(current.start, -WINDOW_DAYS),
    end: addDays(current.start, -1),
  };
  return { current, previous };
};

/** The 28 days before a change went live and the 28 days after it settled. */
export const evaluationWindows = (liveSince: string) => ({
  before: {
    start: addDays(liveSince, -WINDOW_DAYS),
    end: addDays(liveSince, -1),
  },
  after: {
    start: addDays(liveSince, SETTLE_DAYS),
    end: addDays(liveSince, SETTLE_DAYS + WINDOW_DAYS - 1),
  },
});

export const isDue = (liveSince: string, today: string) =>
  evaluationWindows(liveSince).after.end <= addDays(today, -DATA_LAG_DAYS);

const BUCKETS = [1, 2, 3, 5, 10, 20, Infinity];
const bucketOf = (position: number) =>
  BUCKETS.findIndex((upper) => position < upper + 0.5);

/**
 * The site's own click-through rate per position bucket (clicks over
 * impressions of every page in the bucket), so no outside CTR curve is needed.
 */
export const ctrCurve = (pages: PageStats[]) => {
  const sums = BUCKETS.map(() => ({ clicks: 0, impressions: 0 }));
  for (const p of pages) {
    const sum = sums[bucketOf(p.position)]!;
    sum.clicks += p.clicks;
    sum.impressions += p.impressions;
  }
  return (position: number) => {
    const sum = sums[bucketOf(position)]!;
    return sum.impressions === 0 ? 0 : sum.clicks / sum.impressions;
  };
};

export type Opportunity = PageStats & { expectedCtr: number; missed: number };

/**
 * Pages ranked by the clicks they miss against the site's curve. A page with
 * an unevaluated change is left out: one change per page at a time.
 */
export const rankOpportunities = (
  pages: PageStats[],
  log: GrowthEntry[],
  eligible: (page: string) => boolean,
): Opportunity[] => {
  const curve = ctrCurve(pages);
  const open = new Set(log.filter((e) => !e.result).map((e) => e.page));
  return pages
    .filter((p) => !open.has(p.page) && eligible(p.page))
    .map((p) => {
      const expectedCtr = curve(p.position);
      return {
        ...p,
        expectedCtr,
        missed: Math.max(0, p.impressions * expectedCtr - p.clicks),
      };
    })
    .filter((o) => o.missed >= MIN_MISSED_CLICKS)
    .sort((a, b) => b.missed - a.missed);
};

export type Totals = { clicks: number; impressions: number };

/**
 * The page's click growth over the site's, so a seasonal swing of the whole
 * site is not credited to the change. +1 keeps a page with no clicks finite.
 */
export const judge = (
  page: { before: Totals; after: Totals },
  site: { before: Totals; after: Totals },
): { verdict: Verdict; ratio: number } => {
  const pageGrowth = (page.after.clicks + 1) / (page.before.clicks + 1);
  const siteGrowth = (site.after.clicks + 1) / (site.before.clicks + 1);
  const ratio = Math.round((pageGrowth / siteGrowth) * 100) / 100;
  if (
    Math.min(page.before.impressions, page.after.impressions) < MIN_IMPRESSIONS
  )
    return { verdict: 'insufficient', ratio };
  if (pageGrowth / siteGrowth >= BETTER) return { verdict: 'better', ratio };
  if (siteGrowth / pageGrowth >= BETTER) return { verdict: 'worse', ratio };
  return { verdict: 'flat', ratio };
};
