import { describe, expect, it } from 'vitest';

import { CATEGORY_STYLES, categoryStyle } from './category-style';
import { contrastRatio } from './theme-contrast';

describe('categoryStyle', () => {
  it('gives each category its own tint, case-insensitively', () => {
    expect(categoryStyle('Gadgets')).toEqual(categoryStyle('gadgets'));
    const tints = [
      'programming',
      'gadgets',
      'lifestyle',
      'travel',
      'vehicles',
    ].map((c) => categoryStyle(c).tint);
    expect(new Set(tints).size).toBe(tints.length);
  });

  it('falls back to grey for unknown or missing categories', () => {
    expect(categoryStyle('cooking')).toEqual(categoryStyle(undefined));
  });

  it.each(CATEGORY_STYLES.map((s) => [s.tint, s]))(
    'ink is at least 4.5:1 on %s',
    (_, style) => {
      expect(contrastRatio(style.ink, style.tint)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
