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

// Cloudflare percent-encodes both paths of a `_redirects` rule (wrangler's
// parseRedirects runs them through `new URL`), so a raw line also matches the
// encoded request path. The old page is gone, so nothing adds its trailing
// slash: the path without it needs its own rule.
export const tagRedirectLines = (from: string, to: string): string[] => [
  `/blog/tags/${from} /blog/tags/${to}/ 301`,
  `/blog/tags/${from}/ /blog/tags/${to}/ 301`,
];
