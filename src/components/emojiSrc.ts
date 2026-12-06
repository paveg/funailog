import { readFileSync } from 'node:fs';

import { EMOJI_DIR, emojiFileName } from '@/lib/emoji';

export const emojiSrc = (emoji: string): string => {
  const svg = readFileSync(`${EMOJI_DIR}/${emojiFileName(emoji)}`);
  return `data:image/svg+xml;base64,${svg.toString('base64')}`;
};
