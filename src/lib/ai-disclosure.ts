// How much AI took part in writing a post (frontmatter `ai`). The article
// header shows it; the post's own text says what the AI did.

export const AI_LEVELS = ['none', 'assisted', 'drafted'] as const;
export type AiLevel = (typeof AI_LEVELS)[number];

// Posts published from this day on must say. Older posts may leave it out:
// nobody can say now how they were written.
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
