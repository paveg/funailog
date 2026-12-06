import { describe, expect, it } from 'vitest';

import { emojiFileName, isSingleEmoji } from './emoji';

describe('emojiFileName', () => {
  it('names a plain emoji by its code point', () => {
    expect(emojiFileName('🎧')).toBe('1f3a7.svg');
  });

  it('drops the variation selector outside ZWJ sequences', () => {
    expect(emojiFileName('🖥️')).toBe('1f5a5.svg');
    expect(emojiFileName('☸️')).toBe('2638.svg');
  });

  it('keeps every code point of a ZWJ sequence', () => {
    expect(emojiFileName('🏋️‍♂️')).toBe('1f3cb-fe0f-200d-2642-fe0f.svg');
  });
});

describe('isSingleEmoji', () => {
  it('accepts one emoji, with or without a variation selector', () => {
    expect(isSingleEmoji('🎧')).toBe(true);
    expect(isSingleEmoji('👁️')).toBe(true);
  });

  it('rejects text, two emoji and empty strings', () => {
    expect(isSingleEmoji('a')).toBe(false);
    expect(isSingleEmoji('🎧🎧')).toBe(false);
    expect(isSingleEmoji('')).toBe(false);
  });
});
