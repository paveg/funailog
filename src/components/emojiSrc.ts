import { readFileSync } from 'node:fs';

import { EMOJI_DIR, emojiFileName } from '@/lib/emoji';

/** The post's vendored Twemoji SVG as a data URI (validate-content.ts checks it exists). */
export const emojiSrc = (emoji: string): string => {
  const svg = readFileSync(`${EMOJI_DIR}/${emojiFileName(emoji)}`);
  return `data:image/svg+xml;base64,${svg.toString('base64')}`;
};
