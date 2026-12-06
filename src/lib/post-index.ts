import { categoryLabel } from './categories';

export type NavItem = { label: string; href: string; count: number };

/** Category chips above a post list: "all" first, then each category by post count. */
export const categoryNav = (
  categories: readonly (string | undefined)[],
  allLabel: string,
): NavItem[] => {
  const counts = new Map<string, number>();
  for (const category of categories) {
    if (category) counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  const items = [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([slug, count]) => ({
      label: categoryLabel(slug),
      href: `/blog/categories/${slug}/`,
      count,
    }));
  return [
    { label: allLabel, href: '/blog/', count: categories.length },
    ...items,
  ];
};

/** Tags with at least this many posts are indexed; a one-post tag page repeats its post. */
export const MIN_INDEXED_TAG_POSTS = 2;

export type TagCount = { tag: string; count: number };

/** Every tag with its post count, most used first. */
export const tagCounts = (
  tagLists: readonly (readonly string[])[],
): TagCount[] => {
  const counts = new Map<string, number>();
  for (const tags of tagLists) {
    for (const tag of new Set(tags))
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
};
