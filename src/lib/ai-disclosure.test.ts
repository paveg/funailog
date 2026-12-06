import { describe, expect, it } from 'vitest';

import { AI_LEVELS, AI_REQUIRED_FROM, aiFieldError } from './ai-disclosure';

const before = new Date(AI_REQUIRED_FROM.getTime() - 1);
const from = AI_REQUIRED_FROM;

describe('aiFieldError', () => {
  it('accepts every level, before and after the cutoff', () => {
    for (const level of AI_LEVELS) {
      expect(aiFieldError(level, before)).toBeUndefined();
      expect(aiFieldError(level, from)).toBeUndefined();
    }
  });

  it('lets older posts leave it out', () => {
    expect(aiFieldError(undefined, before)).toBeUndefined();
  });

  it('requires it from the cutoff on', () => {
    expect(aiFieldError(undefined, from)).toMatch(/^required/);
    expect(aiFieldError(undefined, new Date('2027-01-01'))).toMatch(
      /^required/,
    );
  });

  it('rejects other values', () => {
    expect(aiFieldError('written', before)).toBe(
      'invalid: "written" (valid: none, assisted, drafted)',
    );
    expect(aiFieldError(true, from)).toMatch(/^invalid/);
  });

  it('starts at midnight JST on 2026-12-06', () => {
    expect(AI_REQUIRED_FROM.toISOString()).toBe('2026-12-05T15:00:00.000Z');
  });
});
