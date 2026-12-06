/**
 * Exits 0 when the current branch may merge without Ryota's review (see
 * src/lib/seo-auto-merge.ts), 1 with the reasons otherwise.
 *
 *   bun scripts/seo-auto-merge.ts [base]   # base defaults to origin/main
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

import {
  AUTO_MERGE_WINDOW_DAYS,
  autoMergeProblems,
  type FileChange,
} from '../src/lib/seo-auto-merge';

const git = (...args: string[]): string =>
  execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const show = (ref: string, path: string): string | null => {
  try {
    return git('show', `${ref}:${path}`);
  } catch {
    return null;
  }
};

const base = process.argv[2] ?? 'origin/main';
const mergeBase = git('merge-base', base, 'HEAD').trim();

const changes: FileChange[] = git(
  'diff',
  '--name-only',
  '-z',
  mergeBase,
  'HEAD',
)
  .split('\0')
  .filter(Boolean)
  .map((path) => ({
    path,
    before: show(mergeBase, path),
    after: existsSync(path) ? readFileSync(path, 'utf8') : null,
  }));

const LOG = 'src/data/growth-log.json';
const entries = (text: string | null): number =>
  text === null ? 0 : (JSON.parse(text) as unknown[]).length;
const weekAgo = git(
  'rev-list',
  '-1',
  `--before=${AUTO_MERGE_WINDOW_DAYS} days ago`,
  base,
).trim();
const recent = Math.max(
  0,
  entries(show(base, LOG)) - (weekAgo ? entries(show(weekAgo, LOG)) : 0),
);

const problems = autoMergeProblems(changes, recent);
if (problems.length > 0) {
  console.log('Needs review:');
  for (const p of problems) console.log(`- ${p}`);
  process.exit(1);
}
console.log(`Metadata-only (${changes.length} files): may merge on its own.`);
