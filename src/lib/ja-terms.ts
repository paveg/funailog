// One spelling per katakana term (Ryota 2026-12-06: 「サーバ」 next to 「サーバー」).
// Words from English -er, -or and -ar take the long vowel, as JIS Z 8301 and the
// Microsoft style guide write them: サーバー, ブラウザー, コンテナー. Technical words
// from -y do not: メモリ, カテゴリ, リポジトリ. Everyday words keep the spelling
// the posts already use: バッテリー, アクセサリー, エントリー.

const KATAKANA = 'ァ-ヴー';

// Stems that take ー. A stem followed by one of these is another word
// (モニタリング, フィルタリング) or a fixed product name (コンテナボックス).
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
const OTHER_WORDS = ['リング', 'ビリティ', 'ボックス'];

type Term = { pattern: RegExp; canonical: string };

const TERMS: Term[] = [
  ...LONG_VOWEL_STEMS.map((stem) => ({
    pattern: new RegExp(`${stem}(?!ー|${OTHER_WORDS.join('|')})`, 'g'),
    canonical: `${stem}ー`,
  })),
  // Standalone words only: メモリーフォーム is a product word.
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

/** Rewrites every katakana term to its one spelling. */
export const fixKatakanaTerms = (text: string): string =>
  TERMS.reduce(
    (result, { pattern, canonical }) => result.replace(pattern, canonical),
    text,
  );

/** The off-spelling terms in `text`, each with the spelling to use. */
export const findKatakanaTerms = (
  text: string,
): { found: string; canonical: string }[] =>
  TERMS.flatMap(({ pattern, canonical }) =>
    [...text.matchAll(pattern)].map(([found]) => ({ found, canonical })),
  );
