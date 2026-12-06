// Category labels (Ryota 2026-12-06: tidy tags and categories). Pages show the
// Japanese label; the slug stays in URLs (/blog/categories/{slug}/) and in
// frontmatter, so no page moves.
const LABELS: Readonly<Record<string, string>> = {
  programming: 'プログラミング',
  design: 'デザイン',
  gadgets: 'ガジェット',
  lifestyle: '暮らし',
  travel: '旅行',
  vehicles: 'クルマ',
  other: 'その他',
};

/** The label shown for a category slug; an unknown slug is shown as is. */
export const categoryLabel = (slug: string): string => LABELS[slug] ?? slug;
