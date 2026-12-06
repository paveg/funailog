// Post emoji are drawn from vendored Twemoji SVGs (src/assets/emoji/), so the
// list thumbnail and the OG card look the same on every device and the build
// needs no network. `bun run emoji:add 🎧` downloads one.

export const EMOJI_DIR = 'src/assets/emoji';

/** Twemoji's file name: code points in hex joined by "-", without U+FE0F unless a ZWJ sequence. */
export const emojiFileName = (emoji: string): string => {
  const points = [...emoji].map((c) => c.codePointAt(0)!.toString(16));
  const kept = points.includes('200d')
    ? points
    : points.filter((p) => p !== 'fe0f');
  return `${kept.join('-')}.svg`;
};

/** One emoji: a single grapheme that is pictographic. */
export const isSingleEmoji = (value: string): boolean => {
  const graphemes = [
    ...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(value),
  ];
  return graphemes.length === 1 && /\p{Extended_Pictographic}/u.test(value);
};
