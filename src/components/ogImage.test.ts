import { describe, expect, it } from 'vitest';

import { titleFontSize } from './ogImage';

describe('OG title size', () => {
  it('OG1: a title within the 32-unit rule gets the full 64px', () => {
    expect(titleFontSize('あ'.repeat(32))).toBe(64);
  });

  it('OG2: longer legacy titles step down, never below 40px', () => {
    expect(titleFontSize('あ'.repeat(36))).toBe(56);
    expect(titleFontSize('あ'.repeat(60))).toBe(48);
    expect(titleFontSize('あ'.repeat(200))).toBe(40);
  });
});
