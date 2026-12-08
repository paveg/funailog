import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { type GrowthEntry, trackOrder } from './seo-growth';
import {
  MAX_REACH_IMPRESSIONS,
  MIN_REACH_GAIN,
  judgeReach,
  linkTried,
  rankLowReach,
  reachAction,
} from './seo-reach';

const entry = (over: Partial<GrowthEntry>): GrowthEntry => ({
  id: '2026-12-x',
  page: '/blog/2024/a/',
  change: 'title: a → b',
  hypothesis: 'h',
  ...over,
});
const done = { evaluated: '2027-01-10', verdict: 'flat' as const };

describe('reachAction', () => {
  it('law: links first, retargets once linked or tried', () => {
    fc.assert(
      fc.property(fc.nat(10), fc.boolean(), (bodyInbound, tried) => {
        // Naive model: retarget needs a reason, link is the default.
        const expected = bodyInbound > 0 || tried ? 'retarget' : 'link';
        expect(reachAction({ bodyInbound, linkTried: tried })).toBe(expected);
      }),
    );
  });

  it('calibration: an unlinked post gets a link, a tried one a retarget', () => {
    expect(reachAction({ bodyInbound: 0, linkTried: false })).toBe('link');
    expect(reachAction({ bodyInbound: 0, linkTried: true })).toBe('retarget');
    expect(reachAction({ bodyInbound: 2, linkTried: false })).toBe('retarget');
  });
});

describe('linkTried', () => {
  it('counts only judged internal links on the same page', () => {
    const page = '/blog/2024/a/';
    const link = 'internal link: /blog/2023/b/ → /blog/2024/a/';
    expect(linkTried(page, [entry({ change: link, result: done })])).toBe(true);
    expect(linkTried(page, [entry({ change: link })])).toBe(false);
    expect(linkTried(page, [entry({ result: done })])).toBe(false);
    expect(
      linkTried(page, [
        entry({ page: '/blog/2024/b/', change: link, result: done }),
      ]),
    ).toBe(false);
  });
});

describe('rankLowReach', () => {
  const post = fc.record({
    page: fc.constantFrom('/blog/2024/a/', '/blog/2024/b/', '/blog/2024/c/'),
    impressions: fc.nat(200),
  });

  it('law: keeps low-reach posts without an open change, most impressions first', () => {
    fc.assert(
      fc.property(
        fc.array(post),
        fc.subarray(['/blog/2024/a/', '/blog/2024/b/']),
        (posts, open) => {
          const log = open.map((page) => entry({ page }));
          const ranked = rankLowReach(posts, log);
          for (const p of ranked) {
            expect(p.impressions).toBeLessThan(MAX_REACH_IMPRESSIONS);
            expect(open).not.toContain(p.page);
          }
          for (let i = 1; i < ranked.length; i++)
            expect(ranked[i - 1]!.impressions).toBeGreaterThanOrEqual(
              ranked[i]!.impressions,
            );
          expect(ranked.length).toBe(
            posts.filter(
              (p) =>
                p.impressions < MAX_REACH_IMPRESSIONS && !open.includes(p.page),
            ).length,
          );
        },
      ),
    );
  });

  it('calibration: a judged change does not block the page', () => {
    const posts = [
      { page: '/blog/2024/a/', impressions: 49 },
      { page: '/blog/2024/b/', impressions: 50 },
      { page: '/blog/2024/c/', impressions: 3 },
    ];
    expect(
      rankLowReach(posts, [entry({ result: done })]).map((p) => p.page),
    ).toEqual(['/blog/2024/a/', '/blog/2024/c/']);
  });
});

describe('judgeReach', () => {
  const totals = fc.record({ clicks: fc.nat(100), impressions: fc.nat(500) });
  const span = fc.record({ before: totals, after: totals });

  it('law: with a flat site, the verdict follows the impression change', () => {
    fc.assert(
      fc.property(span, totals, (page, siteTotals) => {
        const site = { before: siteTotals, after: siteTotals };
        const diff = page.after.impressions - page.before.impressions;
        const expected =
          diff >= MIN_REACH_GAIN
            ? 'better'
            : diff <= -MIN_REACH_GAIN
              ? 'worse'
              : 'flat';
        expect(judgeReach(page, site)).toEqual({
          verdict: expected,
          gain: diff,
        });
      }),
    );
  });

  it('law: more impressions after never makes the verdict worse', () => {
    const rank = { worse: 0, flat: 1, better: 2, insufficient: -1 };
    fc.assert(
      fc.property(span, span, fc.nat(100), (page, site, extra) => {
        const more = {
          ...page,
          after: { ...page.after, impressions: page.after.impressions + extra },
        };
        expect(rank[judgeReach(more, site).verdict]).toBeGreaterThanOrEqual(
          rank[judgeReach(page, site).verdict],
        );
      }),
    );
  });

  it('calibration: 10 → 39 impressions while the site doubled is flat', () => {
    const t = (impressions: number) => ({ clicks: 0, impressions });
    expect(
      judgeReach(
        { before: t(10), after: t(39) },
        { before: t(999), after: t(1999) },
      ),
    ).toEqual({ verdict: 'flat', gain: 19 });
  });
});

describe('trackOrder', () => {
  it('calibration: starts with clicks, then rotates click → index → reach', () => {
    expect(trackOrder([])).toEqual(['click', 'index', 'reach']);
    expect(trackOrder([entry({})])).toEqual(['index', 'reach', 'click']);
    expect(trackOrder([entry({ metric: 'index' })])).toEqual([
      'reach',
      'click',
      'index',
    ]);
    expect(trackOrder([entry({ metric: 'reach' })])).toEqual([
      'click',
      'index',
      'reach',
    ]);
  });

  it('law: every track appears once, after the newest entry track', () => {
    const metric = fc.constantFrom(
      undefined,
      'index' as const,
      'reach' as const,
    );
    fc.assert(
      fc.property(fc.array(metric, { maxLength: 5 }), (metrics) => {
        const order = trackOrder(
          metrics.map((m) => entry(m ? { metric: m } : {})),
        );
        expect(new Set(order).size).toBe(3);
        if (metrics.length > 0)
          expect(order.at(-1)).toBe(metrics.at(-1) ?? 'click');
      }),
    );
  });
});
