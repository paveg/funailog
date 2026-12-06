export type CategoryStyle = { tint: string; ink: string };

const STYLES: Record<string, CategoryStyle> = {
  programming: { tint: '#e6edf7', ink: '#2b4a7a' },
  gadgets: { tint: '#f4ece1', ink: '#6b4a1f' },
  lifestyle: { tint: '#e7f1e8', ink: '#2f5d3a' },
  travel: { tint: '#f6e8eb', ink: '#7a2e3e' },
  vehicles: { tint: '#ebebeb', ink: '#3a3a3a' },
};

const FALLBACK: CategoryStyle = { tint: '#efefef', ink: '#444444' };

export const categoryStyle = (category: string | undefined): CategoryStyle =>
  (category && STYLES[category.toLowerCase()]) || FALLBACK;

export const CATEGORY_STYLES: readonly CategoryStyle[] = [
  ...Object.values(STYLES),
  FALLBACK,
];
