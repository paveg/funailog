import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { findKatakanaTerms, fixKatakanaTerms } from './ja-terms';

describe('katakana terms', () => {
  it('KT1: gives standalone -er/-or/-ar words the long vowel', () => {
    expect(fixKatakanaTerms('自宅サーバを建てる')).toBe('自宅サーバーを建てる');
    expect(fixKatakanaTerms('ブラウザで開く')).toBe('ブラウザーで開く');
    expect(fixKatakanaTerms('コンテナとクラスタ')).toBe(
      'コンテナーとクラスター',
    );
    expect(fixKatakanaTerms('Web サーバ（nginx）')).toBe(
      'Web サーバー（nginx）',
    );
  });

  it('KT2: leaves other words and the right spellings alone', () => {
    for (const text of [
      'サーバーとユーザー',
      'モニタリングとフィルタリング',
      'ユーザビリティ',
      'コンテナボックス',
      'メモリとカテゴリ',
      'メモリーフォームの枕',
      'バッテリーとアクセサリー',
      'エントリーポイント',
      'プレイヤー',
      // A stem inside a longer katakana word is another word or a compound.
      'サーバントリーダーシップ',
      'ユーザブルな設計',
      'ブラウザキャッシュ',
      'サーバレス',
    ]) {
      expect(fixKatakanaTerms(text), text).toBe(text);
      expect(findKatakanaTerms(text), text).toEqual([]);
    }
  });

  it('KT3: drops the long vowel from technical -y words, adds it to everyday ones', () => {
    expect(fixKatakanaTerms('メモリーを増やす')).toBe('メモリを増やす');
    expect(fixKatakanaTerms('アクセサリ類')).toBe('アクセサリー類');
    expect(fixKatakanaTerms('エントリを書く')).toBe('エントリーを書く');
  });

  it('KT4: reports what it would change', () => {
    expect(findKatakanaTerms('サーバとブラウザ')).toEqual([
      { found: 'サーバ', canonical: 'サーバー' },
      { found: 'ブラウザ', canonical: 'ブラウザー' },
    ]);
  });

  it('KT5: is idempotent and finds nothing in its own output', () => {
    const word = fc.constantFrom(
      'サーバ',
      'サーバー',
      'ブラウザ',
      'モニタリング',
      'メモリー',
      'メモリーフォーム',
      'アクセサリ',
      'ユーザビリティ',
      'を',
      'で',
      ' ',
    );
    fc.assert(
      fc.property(fc.array(word), (words) => {
        const fixed = fixKatakanaTerms(words.join(''));
        expect(fixKatakanaTerms(fixed)).toBe(fixed);
        expect(findKatakanaTerms(fixed)).toEqual([]);
      }),
    );
  });
});
