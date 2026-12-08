import { existsSync, readFileSync } from 'node:fs';

import { z } from 'astro/zod';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  type GrowthEntry,
  type PageStats,
  MIN_IMPRESSIONS,
  evaluationWindows,
  isDue,
  isIndexDue,
  judge,
  judgeIndex,
  rankOpportunities,
  recentWindows,
} from './seo-growth';

const totals = fc.record({
  clicks: fc.nat(5_000),
  impressions: fc.nat(200_000),
});
const span = fc.record({ before: totals, after: totals });
const swap = <T>(s: { before: T; after: T }) => ({
  before: s.after,
  after: s.before,
});

describe('judge', () => {
  it('law: swapping before and after swaps better and worse', () => {
    const opposite = {
      better: 'worse',
      worse: 'better',
      flat: 'flat',
      insufficient: 'insufficient',
    } as const;
    fc.assert(
      fc.property(span, span, (page, site) => {
        expect(judge(swap(page), swap(site)).verdict).toBe(
          opposite[judge(page, site).verdict],
        );
      }),
    );
  });

  it('law: a page that grows exactly like the site is flat', () => {
    fc.assert(
      fc.property(
        span.filter(
          (s) => Math.min(s.before.impressions, s.after.impressions) >= 100,
        ),
        (page) => {
          expect(judge(page, page).verdict).toBe('flat');
        },
      ),
    );
  });

  it.each([
    // page clicks 40 → 60 while the site stays flat: 61/41 = 1.49
    [40, 60, 1000, 1000, 'better', 1.49],
    // page halves while the site stays flat
    [40, 20, 1000, 1000, 'worse', 0.51],
    // page and site both drop 20%: a seasonal dip, not the change
    [50, 40, 1000, 800, 'flat', 1],
  ] as const)(
    'calibration: page %d → %d, site %d → %d is %s',
    (pb, pa, sb, sa, verdict, ratio) => {
      const result = judge(
        {
          before: { clicks: pb, impressions: 2000 },
          after: { clicks: pa, impressions: 2000 },
        },
        {
          before: { clicks: sb, impressions: 90_000 },
          after: { clicks: sa, impressions: 90_000 },
        },
      );
      expect(result).toEqual({ verdict, ratio });
    },
  );

  it('gives no verdict on thin data', () => {
    const page = {
      before: { clicks: 1, impressions: MIN_IMPRESSIONS - 1 },
      after: { clicks: 30, impressions: 5000 },
    };
    expect(judge(page, page).verdict).toBe('insufficient');
  });
});

const pageStats = fc.record({
  page: fc.constantFrom('/a/', '/b/', '/c/', '/d/', '/e/'),
  clicks: fc.nat(500),
  impressions: fc.nat(20_000),
  position: fc.double({ min: 1, max: 60, noNaN: true }),
});
const uniquePages = fc.uniqueArray(pageStats, { selector: (p) => p.page });

// Naive model: the expected CTR of a page is the pooled CTR of every page in
// the same position band, bands written out as plain ranges.
const band = (position: number) =>
  position < 1.5
    ? 0
    : position < 2.5
      ? 1
      : position < 3.5
        ? 2
        : position < 5.5
          ? 3
          : position < 10.5
            ? 4
            : position < 20.5
              ? 5
              : 6;
const naiveMissed = (pages: PageStats[], p: PageStats) => {
  const same = pages.filter((q) => band(q.position) === band(p.position));
  const clicks = same.reduce((n, q) => n + q.clicks, 0);
  const impressions = same.reduce((n, q) => n + q.impressions, 0);
  const ctr = impressions === 0 ? 0 : clicks / impressions;
  return Math.max(0, p.impressions * ctr - p.clicks);
};

describe('rankOpportunities', () => {
  it('law: matches the naive model and never ranks a page with an open change', () => {
    fc.assert(
      fc.property(
        uniquePages,
        fc.subarray(['/a/', '/b/', '/c/']),
        (pages, openPages) => {
          const log: GrowthEntry[] = openPages.map((page) => ({
            id: page,
            page,
            change: '',
            hypothesis: '',
          }));
          const ranked = rankOpportunities(pages, log, () => true);
          const expected = pages
            .filter((p) => !openPages.includes(p.page))
            .map((p) => ({ page: p.page, missed: naiveMissed(pages, p) }))
            .filter((o) => o.missed >= 5);
          expect(ranked.map((o) => o.page).sort()).toEqual(
            expected.map((o) => o.page).sort(),
          );
          for (const o of ranked) {
            expect(o.missed).toBeCloseTo(
              expected.find((e) => e.page === o.page)!.missed,
            );
          }
          for (let i = 1; i < ranked.length; i++) {
            expect(ranked[i - 1]!.missed).toBeGreaterThanOrEqual(
              ranked[i]!.missed,
            );
          }
        },
      ),
    );
  });

  it('calibration: the page under its band CTR comes first', () => {
    const ranked = rankOpportunities(
      [
        { page: '/good/', clicks: 90, impressions: 1000, position: 3 },
        { page: '/weak/', clicks: 10, impressions: 1000, position: 3 },
      ],
      [{ id: 'x', page: '/gone/', change: '', hypothesis: '' }],
      () => true,
    );
    // band CTR = 100 / 2000 = 5%: /weak/ misses 1000 × 5% − 10 = 40 clicks
    expect(ranked).toEqual([
      expect.objectContaining({ page: '/weak/', missed: 40 }),
    ]);
  });
});

describe('index verdicts', () => {
  it('judges an index change 28 days after it went live', () => {
    expect(isIndexDue('2026-12-10', '2027-01-06')).toBe(false);
    expect(isIndexDue('2026-12-10', '2027-01-07')).toBe(true);
    expect(judgeIndex(true)).toBe('better');
    expect(judgeIndex(false)).toBe('flat');
  });
});

describe('windows', () => {
  it('compares 28 days before going live with 28 days after settling', () => {
    expect(evaluationWindows('2026-12-10')).toEqual({
      before: { start: '2026-11-12', end: '2026-12-09' },
      after: { start: '2026-12-13', end: '2027-01-09' },
    });
    expect(isDue('2026-12-10', '2027-01-11')).toBe(false);
    expect(isDue('2026-12-10', '2027-01-12')).toBe(true);
  });

  it('reads the last 28 days that Search Console has', () => {
    expect(recentWindows('2026-12-31')).toEqual({
      current: { start: '2026-12-01', end: '2026-12-28' },
      previous: { start: '2026-11-03', end: '2026-11-30' },
    });
  });
});

const growthLog = z.array(
  z.strictObject({
    id: z.string().regex(/^\d{4}-\d{2}-[a-z0-9-]+$/),
    page: z.string().regex(/^\/blog\/\d{4}\/[^/]+\/$/),
    change: z.string().min(1),
    hypothesis: z.string().min(1),
    metric: z.enum(['index', 'reach']).optional(),
    result: z
      .strictObject({
        evaluated: z.iso.date(),
        verdict: z.enum(['better', 'worse', 'flat', 'insufficient']),
        ratio: z.number().positive().optional(),
        gain: z.number().int().optional(),
      })
      .optional(),
  }),
);

describe('src/data/growth-log.json', () => {
  const log = growthLog.parse(
    JSON.parse(readFileSync('src/data/growth-log.json', 'utf-8')),
  );

  it('has unique ids', () => {
    expect(new Set(log.map((e) => e.id)).size).toBe(log.length);
  });

  it('points at posts that exist', () => {
    for (const { page } of log) {
      expect(existsSync(`src/content/blog${page.slice(5, -1)}.mdx`), page).toBe(
        true,
      );
    }
  });

  it('changes one thing per page at a time', () => {
    const open = log.filter((e) => !e.result).map((e) => e.page);
    expect(open.length).toBe(new Set(open).size);
  });

  it('gives a click verdict a ratio, a reach verdict a gain, an index verdict neither', () => {
    for (const e of log.filter((e) => e.result)) {
      expect(e.result!.ratio === undefined, e.id).toBe(e.metric !== undefined);
      expect(e.result!.gain === undefined, e.id).toBe(e.metric !== 'reach');
    }
  });
});
