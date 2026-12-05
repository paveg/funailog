#!/usr/bin/env tsx
/**
 * GitHub Actions の `uses:` がすべてコミット SHA に固定されているかを検査する。
 * タグ（@v4 など）は書き換えられるので使わない。SHA の後ろに `# vX.Y.Z` でバージョンを残す。
 * 更新は Renovate（helpers:pinGitHubActionDigests）が SHA ごと行う。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = '.github/workflows';
const USES = /^\s*-?\s*uses:\s*([^\s#]+)\s*(#\s*(\S+))?/;
const PINNED = /^[^@]+@[0-9a-f]{40}$/;

const problems: string[] = [];
for (const name of readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f))) {
  readFileSync(join(DIR, name), 'utf-8')
    .split('\n')
    .forEach((line, i) => {
      const match = USES.exec(line);
      if (!match) return;
      const [, ref, , version] = match;
      if (ref!.startsWith('./') || ref!.startsWith('docker://')) return;
      if (!PINNED.test(ref!)) {
        problems.push(
          `${DIR}/${name}:${i + 1}: ${ref} is not pinned to a commit SHA`,
        );
      } else if (!version) {
        problems.push(
          `${DIR}/${name}:${i + 1}: ${ref} needs a "# vX.Y.Z" comment`,
        );
      }
    });
}

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('All GitHub Actions are pinned to commit SHAs.');
