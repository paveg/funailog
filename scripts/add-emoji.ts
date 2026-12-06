#!/usr/bin/env bun
/**
 * Vendors Twemoji SVGs into src/assets/emoji/ (graphics CC-BY 4.0, credited on the about page).
 *
 * Usage:
 *   bun run emoji:add 🎧 🛒      # specific emoji
 *   bun run emoji:add            # every topic emoji (src/lib/topics.ts) not vendored yet
 */
import { existsSync, writeFileSync } from 'node:fs';

import { EMOJI_DIR, emojiFileName } from '../src/lib/emoji';
import { TOPIC_IDS, TOPICS } from '../src/lib/topics';

const TWEMOJI =
  'https://raw.githubusercontent.com/jdecked/twemoji/v17.0.3/assets/svg';

const fromTopics = () => TOPIC_IDS.map((id) => TOPICS[id].emoji);

const wanted = [
  ...new Set(
    process.argv.slice(2).length ? process.argv.slice(2) : fromTopics(),
  ),
];
let failed = false;
for (const emoji of wanted) {
  const name = emojiFileName(emoji);
  const path = `${EMOJI_DIR}/${name}`;
  if (existsSync(path)) continue;
  const res = await fetch(`${TWEMOJI}/${name}`);
  if (!res.ok) {
    console.error(
      `✗ ${emoji} (${name}): ${res.status}, not in Twemoji v17.0.3`,
    );
    failed = true;
    continue;
  }
  writeFileSync(path, await res.text());
  console.log(`✓ ${emoji} → ${path}`);
}
if (failed) throw new Error('some emoji could not be downloaded');
