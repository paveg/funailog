/**
 * Tag filtering utilities
 * Filters out abstract or meaningless tags
 */

/** Year pattern (2020-2039) */
const YEAR_PATTERN = /^20[2-3]\d$/;

/** Tags that are too abstract or meaningless */
const BLOCKLIST = new Set(['その他', 'other', 'misc', 'etc']);

/**
 * Check if a tag is meaningful
 */
export function isValidTag(tag: string): boolean {
  // Filter year tags
  if (YEAR_PATTERN.test(tag)) return false;

  // Filter blocklisted tags
  if (BLOCKLIST.has(tag.toLowerCase())) return false;

  // Filter very short tags (1 char)
  if (tag.length < 2) return false;

  return true;
}

/**
 * Filter tags to only include meaningful ones
 */
export function filterTags(tags: string[]): string[] {
  return tags.filter(isValidTag);
}

// Tag spelling (Ryota 2026-12-06: tidy tags and categories). A tag is the
// common Japanese word for a general idea (シェル, パフォーマンス) and the
// official spelling for a name (Ghostty, Dell, TypeScript). Katakana follows
// src/lib/ja-terms.ts. A tag's page is /blog/tags/{tag}/, so a renamed tag
// keeps a 301 from its old page in public/_redirects (tags.test.ts checks it).

/** Old tag → the tag that replaced it. */
export const RENAMED_TAGS: Readonly<Record<string, string>> = {
  自宅サーバ: '自宅サーバー',
  terminal: 'ターミナル',
  shell: 'シェル',
  mouse: 'マウス',
  Performance: 'パフォーマンス',
  Middleware: 'ミドルウェア',
  ghostty: 'Ghostty',
  devbox: 'Devbox',
  lima: 'Lima',
  DELL: 'Dell',
  LEXUS: 'レクサス',
  ランドクルーザー: 'ランドクルーザープラド',
  プラド: 'ランドクルーザープラド',
};

const fold = (tag: string): string => tag.normalize('NFKC').toLowerCase();

/** Problems with one post's tags, given every tag in use on the site. */
export const tagProblems = (
  tags: readonly string[],
  allTags: readonly string[],
): string[] => {
  const problems: string[] = [];
  for (const tag of tags) {
    const renamed = RENAMED_TAGS[tag];
    if (renamed) problems.push(`tag "${tag}" was renamed to "${renamed}"`);
    const twin = allTags.find(
      (other) => other !== tag && fold(other) === fold(tag),
    );
    if (twin) problems.push(`tag "${tag}" is spelled "${twin}" elsewhere`);
  }
  return problems;
};

/** The `_redirects` lines for a renamed tag's old page, as written and percent-encoded. */
export const tagRedirectLines = (from: string, to: string): string[] => [
  ...new Set([
    `/blog/tags/${from}/ /blog/tags/${to}/ 301`,
    `/blog/tags/${encodeURIComponent(from)}/ /blog/tags/${encodeURIComponent(to)}/ 301`,
  ]),
];
