import { describe, expect, it } from 'vitest';

import { categoryNav, tagCounts } from './post-index';

describe('categoryNav', () => {
  it('puts "all" first with the total, then categories by count', () => {
    expect(
      categoryNav(
        ['gadgets', 'programming', 'programming', undefined],
        'すべて',
      ),
    ).toEqual([
      { label: 'すべて', href: '/blog/', count: 4 },
      { label: 'programming', href: '/blog/categories/programming/', count: 2 },
      { label: 'gadgets', href: '/blog/categories/gadgets/', count: 1 },
    ]);
  });

  it('breaks count ties by name', () => {
    expect(
      categoryNav(['vehicles', 'travel'], 'all').map((i) => i.label),
    ).toEqual(['all', 'travel', 'vehicles']);
  });
});

describe('tagCounts', () => {
  it('counts each tag once per post, most used first', () => {
    expect(tagCounts([['go', 'go', 'ci'], ['go'], []])).toEqual([
      { tag: 'go', count: 2 },
      { tag: 'ci', count: 1 },
    ]);
  });
});
