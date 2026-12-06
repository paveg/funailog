import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  type Coverage,
  MIN_INDEX_AGE_DAYS,
  OVERLAP_SCORE,
  bodyLinks,
  coverageOf,
  indexAction,
  linkSources,
  nearest,
  overlap,
} from './seo-index';

describe('coverageOf', () => {
  it.each([
    ['Submitted and indexed', 'indexed'],
    ['Indexed, not submitted in sitemap', 'indexed'],
    ['Crawled - currently not indexed', 'crawled'],
    ['Discovered - currently not indexed', 'discovered'],
    ['URL is unknown to Google', 'unknown'],
    ["Excluded by 'noindex' tag", 'other'],
    ['Page with redirect', 'other'],
    [undefined, 'other'],
  ] as const)('calibration: %s → %s', (state, coverage) => {
    expect(coverageOf(state)).toBe(coverage);
  });
});

const coverage = fc.constantFrom<Coverage>(
  'indexed',
  'crawled',
  'discovered',
  'unknown',
  'other',
);
const facts = fc.record({
  coverage,
  ageDays: fc.nat(3000),
  bodyInbound: fc.nat(10),
  nearestScore: fc.nat(8),
});

// Naive model: the decision table from the skill, one row per case.
const naiveAction = (f: {
  coverage: Coverage;
  ageDays: number;
  bodyInbound: number;
  nearestScore: number;
}) => {
  const old = f.ageDays >= 28;
  const overlaps = f.nearestScore >= 4;
  const linked = f.bodyInbound >= 1;
  if (f.coverage === 'indexed') return 'none';
  if (f.coverage === 'other') return 'fix';
  if (!old) return 'wait';
  if (f.coverage === 'discovered' || f.coverage === 'unknown') return 'link';
  if (overlaps) return 'consolidate';
  return linked ? 'refresh' : 'link';
};

describe('indexAction', () => {
  it('law: matches the decision table', () => {
    fc.assert(
      fc.property(facts, (f) => {
        expect(indexAction(f)).toBe(naiveAction(f));
      }),
    );
  });

  it.each([
    // fish-to-zsh on 2026-12-06: crawled, overlaps the dotfiles post
    ['crawled', 1181, 0, OVERLAP_SCORE, 'consolidate'],
    // react-query-offline-first: crawled, no body links, no close twin
    ['crawled', 337, 0, 3, 'link'],
    // zod-to-valibot-migration: crawled, already linked from 3 bodies
    ['crawled', 365, 3, 3, 'refresh'],
    // kubernetes-go-disruption-tolerant-workloads: 38 days old
    ['discovered', 38, 0, 3, 'link'],
    ['discovered', MIN_INDEX_AGE_DAYS - 1, 0, 0, 'wait'],
  ] as const)(
    'calibration: %s, %d days, %d body links, overlap %d → %s',
    (c, ageDays, bodyInbound, nearestScore, action) => {
      expect(
        indexAction({ coverage: c, ageDays, bodyInbound, nearestScore }),
      ).toBe(action);
    },
  );
});

const post = fc.record({
  page: fc.constantFrom('/a/', '/b/', '/c/', '/d/', '/e/', '/f/'),
  topic: fc.constantFrom('devenv', 'travel', 'infra'),
  tags: fc.uniqueArray(
    fc.constantFrom('zsh', 'dotfiles', 'k8s', 'go', 'hokkaido'),
  ),
});
const posts = fc.uniqueArray(post, { selector: (p) => p.page });

describe('overlap and nearest', () => {
  it('law: overlap is symmetric and nearest has the highest overlap', () => {
    fc.assert(
      fc.property(post, posts, (p, others) => {
        for (const o of others) expect(overlap(p, o)).toBe(overlap(o, p));
        const best = Math.max(
          0,
          ...others.filter((o) => o.page !== p.page).map((o) => overlap(p, o)),
        );
        expect(nearest(p, others)?.score ?? 0).toBe(best);
      }),
    );
  });

  it('calibration: same topic and two shared tags reach the overlap bar', () => {
    const fish = {
      page: '/fish/',
      topic: 'devenv',
      tags: ['zsh', 'dotfiles', 'shell'],
    };
    const dots = { page: '/dots/', topic: 'devenv', tags: ['dotfiles', 'zsh'] };
    expect(nearest(fish, [fish, dots])).toEqual({ page: '/dots/', score: 4 });
  });
});

describe('linkSources', () => {
  it('law: only related posts, best overlap first, then most clicks', () => {
    fc.assert(
      fc.property(
        post,
        fc.uniqueArray(fc.record({ p: post, clicks: fc.nat(500) }), {
          selector: (x) => x.p.page,
        }),
        (target, raw) => {
          const indexed = raw.map((x) => ({ ...x.p, clicks: x.clicks }));
          const got = linkSources(target, indexed, 10);
          const expected = indexed.filter(
            (p) => p.page !== target.page && overlap(target, p) > 0,
          );
          expect(got.map((p) => p.page).sort()).toEqual(
            expected.map((p) => p.page).sort(),
          );
          for (let i = 1; i < got.length; i++) {
            const [a, b] = [got[i - 1]!, got[i]!];
            expect(
              a.score > b.score ||
                (a.score === b.score && a.clicks >= b.clicks),
            ).toBe(true);
          }
        },
      ),
    );
  });
});

describe('bodyLinks', () => {
  it('calibration: markdown links, bare card URLs, no assets or dates', () => {
    const body = [
      '[前回](/blog/2026/smarthome-design-overview/)に続き',
      '[part 2](/blog/2026/k8s-part2) と',
      'https://www.funailog.com/blog/2024/review-monitors-u4025qw-dell',
      '![hero](../../assets/blog/2024/review-monitors-u4025qw-dell/hero.png)',
      '[見出し](/blog/2025/zod-to-valibot-migration#why)',
    ].join('\n');
    expect(bodyLinks(body)).toEqual([
      '/blog/2026/smarthome-design-overview/',
      '/blog/2026/k8s-part2/',
      '/blog/2024/review-monitors-u4025qw-dell/',
      '/blog/2025/zod-to-valibot-migration/',
    ]);
  });
});
