// Japanese posts write numbers next to Japanese text without a space:
// 「3年」「89%軽く」「HTTP 400で」 (Ryota 2026-12-06). Spaces between Latin
// words and Japanese stay; the browser's text-autospace adds the visual gap.

const JA =
  '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々〆、。・「」『』（）【】';

// A number token: digits with separators, an optional %, not part of a
// Latin word (so "BT2" and "U4025QW" are names, not numbers).
const NUMBER = '\\d(?:[\\d.,]*\\d)?%?';
const SPACE_AFTER_NUMBER = new RegExp(
  `(?<![\\p{Script=Latin}\\d.,])(${NUMBER}) +(?=[${JA}])`,
  'gu',
);
const SPACE_BEFORE_NUMBER = new RegExp(
  `(?<=[${JA}]) +(${NUMBER})(?![\\p{Script=Latin}\\d])`,
  'gu',
);

/** Removes the spaces between numbers and Japanese text. */
export const fixNumberSpacing = (text: string): string =>
  text.replace(SPACE_AFTER_NUMBER, '$1').replace(SPACE_BEFORE_NUMBER, '$1');

export const hasNumberSpacing = (text: string): boolean =>
  fixNumberSpacing(text) !== text;
