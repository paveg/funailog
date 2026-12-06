import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  filterTags,
  RENAMED_TAGS,
  tagProblems,
  tagRedirectLines,
} from './tags';

describe('tags', () => {
  it('TG1: drops year, catch-all and one-letter tags', () => {
    expect(filterTags(['2026', 'その他', 'a', 'Hono'])).toEqual(['Hono']);
  });

  it('TG2: flags old tag names and tags spelled two ways', () => {
    expect(tagProblems(['shell'], ['shell'])).toEqual([
      'tag "shell" was renamed to "シェル"',
    ]);
    expect(tagProblems(['typescript'], ['TypeScript', 'typescript'])).toEqual([
      'tag "typescript" is spelled "TypeScript" elsewhere',
    ]);
    expect(tagProblems(['Hono', 'シェル'], ['Hono', 'シェル'])).toEqual([]);
  });

  it('TG3: every renamed tag 301s to a current tag, with and without the slash', () => {
    const redirects = readFileSync('public/_redirects', 'utf8').split('\n');
    for (const [from, to] of Object.entries(RENAMED_TAGS)) {
      expect(RENAMED_TAGS[to], `${to} is renamed again`).toBeUndefined();
      for (const line of tagRedirectLines(from, to)) {
        expect(redirects, line).toContain(line);
      }
    }
  });
});
