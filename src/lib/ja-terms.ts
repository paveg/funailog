const KATAKANA = 'ァ-ヴー';

const LONG_VOWEL_STEMS = [
  'アダプタ',
  'エディタ',
  'クラスタ',
  'コネクタ',
  'コンテナ',
  'コントローラ',
  'コンパイラ',
  'コンピュータ',
  'サーバ',
  'ドライバ',
  'ハンドラ',
  'パラメータ',
  'フィルタ',
  'ブラウザ',
  'プリンタ',
  'プロセッサ',
  'プロバイダ',
  'ヘッダ',
  'マネージャ',
  'モニタ',
  'ユーザ',
  'レイヤ',
];
const OTHER_WORD_SUFFIXES = ['リング', 'ビリティ', 'ボックス'];

type Term = { pattern: RegExp; canonical: string };

const TERMS: Term[] = [
  ...LONG_VOWEL_STEMS.map((stem) => ({
    pattern: new RegExp(`${stem}(?!ー|${OTHER_WORD_SUFFIXES.join('|')})`, 'g'),
    canonical: `${stem}ー`,
  })),
  {
    pattern: new RegExp(`メモリー(?![${KATAKANA}])`, 'g'),
    canonical: 'メモリ',
  },
  {
    pattern: new RegExp(`アクセサリ(?![${KATAKANA}])`, 'g'),
    canonical: 'アクセサリー',
  },
  {
    pattern: new RegExp(`エントリ(?![${KATAKANA}])`, 'g'),
    canonical: 'エントリー',
  },
];

export const fixKatakanaTerms = (text: string): string =>
  TERMS.reduce(
    (result, { pattern, canonical }) => result.replace(pattern, canonical),
    text,
  );

export const findKatakanaTerms = (
  text: string,
): { found: string; canonical: string }[] =>
  TERMS.flatMap(({ pattern, canonical }) =>
    [...text.matchAll(pattern)].map(([found]) => ({ found, canonical })),
  );
