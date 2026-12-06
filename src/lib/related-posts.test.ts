import type { CollectionEntry } from 'astro:content';

import { describe, expect, it } from 'vitest';

import { getRelatedPosts } from './related-posts';

const post = (id: string, tags: string[], day: number) =>
  ({
    id,
    data: {
      category: 'gadgets',
      tags,
      isPublished: true,
      published: new Date(2026, 0, day),
    },
  }) as unknown as CollectionEntry<'blog'>;

const current = post('current', ['ha'], 1);
const all = [current, post('a', ['ha'], 2), post('b', [], 3), post('c', [], 4)];

describe('getRelatedPosts', () => {
  it('RP1: ranks shared tags first, then newer posts, without the current post', () => {
    expect(getRelatedPosts(current, all).map((p) => p.id)).toEqual([
      'a',
      'c',
      'b',
    ]);
  });

  it('RP2: leaves out posts the series nav already links', () => {
    expect(getRelatedPosts(current, all, 3, ['a']).map((p) => p.id)).toEqual([
      'c',
      'b',
    ]);
  });
});
