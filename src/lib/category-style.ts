// One look per category for images that stand in for a post without a photo
// (list thumbnails, the OG card): a Lucide icon on a pale tint. The icon colour
// is at least 3:1 on its tint (WCAG 1.4.11), checked in category-style.test.ts.

export type CategoryIcon =
  | 'CodeXml'
  | 'MonitorSmartphone'
  | 'House'
  | 'Plane'
  | 'Car'
  | 'Tag';

export type CategoryStyle = { icon: CategoryIcon; tint: string; ink: string };

const STYLES: Record<string, CategoryStyle> = {
  programming: { icon: 'CodeXml', tint: '#e6edf7', ink: '#2b4a7a' },
  gadgets: { icon: 'MonitorSmartphone', tint: '#f4ece1', ink: '#6b4a1f' },
  lifestyle: { icon: 'House', tint: '#e7f1e8', ink: '#2f5d3a' },
  travel: { icon: 'Plane', tint: '#f6e8eb', ink: '#7a2e3e' },
  vehicles: { icon: 'Car', tint: '#ebebeb', ink: '#3a3a3a' },
};

const FALLBACK: CategoryStyle = {
  icon: 'Tag',
  tint: '#efefef',
  ink: '#444444',
};

export const categoryStyle = (category: string | undefined): CategoryStyle =>
  (category && STYLES[category.toLowerCase()]) || FALLBACK;

export const CATEGORY_STYLES: readonly CategoryStyle[] = [
  ...Object.values(STYLES),
  FALLBACK,
];
