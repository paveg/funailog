import { describe, expect, it } from 'vitest';

import { displayHeading, isLive, isScheduled } from './posts';

describe('displayHeading', () => {
  it('PH1: uses heading when a post has one', () => {
    expect(
      displayHeading({ title: '長い SEO 用のタイトル', heading: '短い見出し' }),
    ).toBe('短い見出し');
  });

  it('PH2: falls back to title until a heading is written', () => {
    expect(displayHeading({ title: 'タイトル' })).toBe('タイトル');
  });
});

describe('isLive', () => {
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
  const post = (published: string, isPublished = true) => ({
    isPublished,
    published: day(published),
  });

  it('PL1: a draft is never live, even after its day', () => {
    expect(
      isLive(post('2026-01-01', false), new Date('2026-12-31T00:00:00Z')),
    ).toBe(false);
  });

  it('PL2: a past or same-day post is live', () => {
    const now = new Date('2026-12-11T03:00:00+09:00');
    expect(isLive(post('2026-12-10'), now)).toBe(true);
    expect(isLive(post('2026-12-11'), now)).toBe(true);
  });

  it('PL3: a future post waits until its day starts in JST, not UTC', () => {
    // 06:00 JST on 12/11 is still 12/10 in UTC: the daily rebuild must already publish it.
    expect(
      isLive(post('2026-12-11'), new Date('2026-12-11T06:00:00+09:00')),
    ).toBe(true);
    expect(
      isLive(post('2026-12-11'), new Date('2026-12-10T23:59:59+09:00')),
    ).toBe(false);
  });
});

describe('isScheduled', () => {
  const now = new Date('2026-12-06T12:00:00+09:00');
  const post = (published: string, isPublished = true) => ({
    isPublished,
    published: new Date(`${published}T00:00:00Z`),
  });

  it('PS1: only a published post with a future day is scheduled', () => {
    expect(isScheduled(post('2026-12-11'), now)).toBe(true);
    expect(isScheduled(post('2026-12-06'), now)).toBe(false);
    expect(isScheduled(post('2026-12-11', false), now)).toBe(false);
  });
});
