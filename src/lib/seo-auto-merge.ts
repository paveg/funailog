/**
 * The gate for merging an SEO growth PR without Ryota's review. A PR passes
 * only when it changes post metadata (`title`, `description`), adds or
 * removes internal links, records the change in the growth log, and drops
 * heading allowances. Anything else, body text included, waits for Ryota.
 * `.github/workflows/seo-contract.yml` runs it through `scripts/seo-auto-merge.ts`.
 */
import { parse as parseYAML } from 'yaml';

import type { GrowthEntry } from './seo-growth';

export type FileChange = {
  path: string;
  before: string | null;
  after: string | null;
};

const POST = /^src\/content\/blog\/(\d{4})\/([^/]+)\.mdx$/;
const GROWTH_LOG = 'src/data/growth-log.json';
const HEADING_ALLOW = 'heading-rules.allow.json';
const METADATA_KEYS = new Set(['title', 'description']);
/** New growth-log entries allowed on main per this many days, this PR included. */
export const AUTO_MERGE_WINDOW_DAYS = 7;

export const pageOf = (path: string): string | null => {
  const m = POST.exec(path);
  return m ? `/blog/${m[1]}/${m[2]}/` : null;
};

const splitPost = (
  source: string,
): { data: Record<string, unknown>; body: string } | null => {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(source);
  if (!m?.[1]) return null;
  const data = parseYAML(m[1]) as unknown;
  if (typeof data !== 'object' || data === null) return null;
  return {
    data: data as Record<string, unknown>,
    body: source.slice(m[0].length),
  };
};

/** `[label](/blog/...)` → `label`, so added or removed internal links compare equal. */
export const withoutInternalLinks = (body: string): string =>
  body.replace(/(?<!!)\[([^\]\n]*)\]\(\/blog\/[^)\s]*\)/g, '$1');

const changedKeys = (
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): string[] =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
    (k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]),
  );

const parseJSON = <T>(text: string | null, fallback: T): T =>
  text === null ? fallback : (JSON.parse(text) as T);

const sameEntry = (a: GrowthEntry, b: GrowthEntry) =>
  a.id === b.id &&
  a.page === b.page &&
  a.change === b.change &&
  a.hypothesis === b.hypothesis;

/**
 * Reasons the PR needs Ryota's review; empty means it may merge on its own.
 * `recentEntries` = growth-log entries added on main in the last
 * AUTO_MERGE_WINDOW_DAYS days.
 */
export const autoMergeProblems = (
  changes: FileChange[],
  recentEntries: number,
): string[] => {
  const problems: string[] = [];
  const metadataPages = new Set<string>();
  let postsChanged = 0;
  let loggedPages = new Set<string>();
  let logChanged = false;

  for (const { path, before, after } of changes) {
    const page = pageOf(path);
    if (page) {
      if (before === null || after === null) {
        problems.push(`${path}: post added or removed`);
        continue;
      }
      const a = splitPost(before);
      const b = splitPost(after);
      if (!a || !b) {
        problems.push(`${path}: frontmatter not found`);
        continue;
      }
      postsChanged += 1;
      const keys = changedKeys(a.data, b.data);
      const other = keys.filter((k) => !METADATA_KEYS.has(k));
      if (other.length > 0) {
        problems.push(`${path}: frontmatter ${other.join(', ')} changed`);
      }
      if (keys.some((k) => METADATA_KEYS.has(k))) metadataPages.add(page);
      if (withoutInternalLinks(a.body) !== withoutInternalLinks(b.body)) {
        problems.push(`${path}: body changed beyond internal links`);
      }
    } else if (path === GROWTH_LOG) {
      logChanged = true;
      const was = parseJSON<GrowthEntry[]>(before, []);
      const now = parseJSON<GrowthEntry[]>(after, []);
      const byId = new Map(now.map((e) => [e.id, e]));
      for (const e of was) {
        const n = byId.get(e.id);
        if (!n || !sameEntry(e, n)) {
          problems.push(`${GROWTH_LOG}: entry ${e.id} removed or rewritten`);
        }
      }
      const known = new Map(was.map((e) => [e.id, e]));
      const added = now.filter((e) => !known.has(e.id));
      const judged = now.filter(
        (e) =>
          known.has(e.id) &&
          JSON.stringify(known.get(e.id)?.result) !== JSON.stringify(e.result),
      );
      if (added.length + recentEntries > 1) {
        problems.push(
          `${GROWTH_LOG}: more than one new change in ${AUTO_MERGE_WINDOW_DAYS} days`,
        );
      }
      loggedPages = new Set([...added, ...judged].map((e) => e.page));
    } else if (path === HEADING_ALLOW) {
      const was = parseJSON<Record<string, string[]>>(before, {});
      const now = parseJSON<Record<string, string[]>>(after, {});
      for (const [key, rules] of Object.entries(now)) {
        const old = new Set(was[key] ?? []);
        if (rules.some((r) => !old.has(r))) {
          problems.push(`${HEADING_ALLOW}: allowance added for ${key}`);
        }
      }
    } else {
      problems.push(`${path}: not a post or SEO data file`);
    }
  }

  if (metadataPages.size > 1) {
    problems.push(`title/description changed on ${metadataPages.size} posts`);
  }
  for (const page of metadataPages) {
    if (!loggedPages.has(page)) {
      problems.push(`${page}: metadata changed without a growth-log entry`);
    }
  }
  if (postsChanged > 0 && !logChanged) {
    problems.push('posts changed without a growth-log entry');
  }
  return problems;
};
