import { readFileSync } from 'node:fs';

import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { contrastRatio, readTokens } from './theme-contrast';

const css = readFileSync('src/styles/theme.css', 'utf-8');
const themes = {
  light: readTokens(css, ':root'),
  dark: readTokens(css, '.dark'),
};

/** [foreground, background, minimum ratio]: text 4.5:1, control outlines 3:1 (WCAG 1.4.3, 1.4.11). */
const PAIRS: readonly (readonly [string, string, number])[] = [
  ['foreground', 'background', 4.5],
  ['text-sub', 'background', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'code-bg', 4.5],
  ['foreground', 'code-bg', 4.5],
  ['code-keyword', 'code-bg', 4.5],
  ['code-string', 'code-bg', 4.5],
  ['link', 'background', 4.5],
  ['link-hover', 'background', 4.5],
  ['link-visited', 'background', 4.5],
  ['primary-foreground', 'primary', 4.5],
  ['secondary-foreground', 'secondary', 4.5],
  ['foreground', 'note-bg', 4.5],
  ['warn', 'warn-bg', 4.5],
  ['destructive-foreground', 'destructive', 4.5],
  ['input', 'background', 3],
  ['ring', 'background', 3],
];

describe.each(Object.entries(themes))('%s theme', (_name, tokens) => {
  it.each(PAIRS)('%s on %s is at least %d:1', (fg, bg, min) => {
    const a = tokens[fg];
    const b = tokens[bg];
    expect(a, `--${fg}`).toBeDefined();
    expect(b, `--${bg}`).toBeDefined();
    expect(contrastRatio(a as string, b as string)).toBeGreaterThanOrEqual(min);
  });
});

describe('contrastRatio', () => {
  // Calibration: the WCAG extremes and a known mid grey.
  it('matches known values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  // Laws: symmetric, and between 1 and 21.
  it('is symmetric and bounded', () => {
    const hex = fc
      .integer({ min: 0, max: 0xffffff })
      .map((n) => `#${n.toString(16).padStart(6, '0')}`);
    fc.assert(
      fc.property(hex, hex, (a, b) => {
        const r = contrastRatio(a, b);
        expect(r).toBeCloseTo(contrastRatio(b, a), 10);
        expect(r).toBeGreaterThanOrEqual(1);
        expect(r).toBeLessThanOrEqual(21);
      }),
    );
  });
});
