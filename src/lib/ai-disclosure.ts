export const AI_LEVELS = ['none', 'assisted', 'drafted'] as const;
export type AiLevel = (typeof AI_LEVELS)[number];

export const AI_REQUIRED_FROM = new Date('2026-12-06T00:00:00+09:00');

export const aiFieldError = (
  ai: unknown,
  published: Date,
): string | undefined => {
  if (ai === undefined) {
    return published >= AI_REQUIRED_FROM
      ? `required for posts published from 2026-12-06 (${AI_LEVELS.join(', ')})`
      : undefined;
  }
  return (AI_LEVELS as readonly unknown[]).includes(ai)
    ? undefined
    : `invalid: "${String(ai)}" (valid: ${AI_LEVELS.join(', ')})`;
};
