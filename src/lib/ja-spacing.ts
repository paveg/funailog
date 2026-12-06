const JA =
  '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々〆、。・「」『』（）【】';

const NUMBER = '\\d(?:[\\d.,]*\\d)?%?';
const SPACE_AFTER_NUMBER = new RegExp(
  `(?<![\\p{Script=Latin}\\d.,])(${NUMBER}) +(?=[${JA}])`,
  'gu',
);
const SPACE_BEFORE_NUMBER = new RegExp(
  `(?<=[${JA}]) +(${NUMBER})(?![\\p{Script=Latin}\\d])`,
  'gu',
);

export const fixNumberSpacing = (text: string): string =>
  text.replace(SPACE_AFTER_NUMBER, '$1').replace(SPACE_BEFORE_NUMBER, '$1');

export const hasNumberSpacing = (text: string): boolean =>
  fixNumberSpacing(text) !== text;
