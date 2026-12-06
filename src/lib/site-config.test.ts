import { globSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import config from '../../astro.config';

describe('astro.config.ts', () => {
  it('SC1: stays a static build served as Workers static assets', () => {
    expect(config.adapter).toBeUndefined();
    expect(config.output ?? 'static').toBe('static');
  });

  it('SC2: never exposes the dev server beyond localhost', () => {
    const server =
      typeof config.server === 'function' ? undefined : config.server;
    expect(server?.host ?? false).toBe(false);
  });

  it('SC3: downloads no web font (device fonts only)', () => {
    for (const file of globSync(
      'src/{styles,layouts,components}/**/*.{css,astro}',
    )) {
      expect(readFileSync(file, 'utf-8'), file).not.toMatch(
        /@font-face|fonts\.googleapis/,
      );
    }
  });
});
