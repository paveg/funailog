import { describe, expect, it } from 'vitest';

import { CATEGORY_STYLES, categoryStyle } from './category-style';
import { contrastRatio } from './theme-contrast';

describe('categoryStyle', () => {
  it('maps each category to its own icon, case-insensitively', () => {
    expect(categoryStyle('programming').icon).toBe('CodeXml');
    expect(categoryStyle('Gadgets').icon).toBe('MonitorSmartphone');
  });

  it('falls back to a tag icon for unknown or missing categories', () => {
    expect(categoryStyle('cooking').icon).toBe('Tag');
    expect(categoryStyle(undefined).icon).toBe('Tag');
  });

  it.each(CATEGORY_STYLES.map((s) => [s.icon, s]))(
    '%s icon is at least 4.5:1 on its tint',
    (_, style) => {
      expect(contrastRatio(style.ink, style.tint)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
