const LABELS: Readonly<Record<string, string>> = {
  programming: 'プログラミング',
  design: 'デザイン',
  gadgets: 'ガジェット',
  lifestyle: '暮らし',
  travel: '旅行',
  vehicles: 'クルマ',
  other: 'その他',
};

export const categoryLabel = (slug: string): string => LABELS[slug] ?? slug;
