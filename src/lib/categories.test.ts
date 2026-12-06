import { describe, expect, it } from 'vitest';

import { categoryLabel } from './categories';

describe('categoryLabel', () => {
  it('CL1: shows the Japanese label and falls back to the slug', () => {
    expect(categoryLabel('programming')).toBe('プログラミング');
    expect(categoryLabel('vehicles')).toBe('クルマ');
    expect(categoryLabel('unknown')).toBe('unknown');
  });
});
