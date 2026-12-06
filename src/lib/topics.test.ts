import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { EMOJI_DIR, emojiFileName, isSingleEmoji } from './emoji';
import { isTopic, TOPIC_IDS, TOPICS } from './topics';

describe('TOPICS', () => {
  it('gives every topic its own single emoji', () => {
    const emojis = TOPIC_IDS.map((id) => TOPICS[id].emoji);
    expect(emojis.every(isSingleEmoji)).toBe(true);
    expect(new Set(emojis).size).toBe(emojis.length);
  });

  it('has every topic emoji vendored', () => {
    for (const id of TOPIC_IDS) {
      expect(
        existsSync(`${EMOJI_DIR}/${emojiFileName(TOPICS[id].emoji)}`),
        id,
      ).toBe(true);
    }
  });
});

describe('isTopic', () => {
  it('accepts listed topics only', () => {
    expect(isTopic('infra')).toBe(true);
    expect(isTopic('toString')).toBe(false);
    expect(isTopic(undefined)).toBe(false);
  });
});
