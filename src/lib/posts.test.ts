import { describe, expect, it } from 'vitest';

import { displayHeading } from './posts';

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
