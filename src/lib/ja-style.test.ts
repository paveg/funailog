import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { findJaStyleIssues } from './ja-style';

const rules = (text: string) => findJaStyleIssues(text).map((i) => i.rule);

// Sentences taken from the posts the rules were distilled from.
const HITS: [string, string][] = [
  ['Chapter 6はあっという間です:', 'colon-predicate'],
  ['リネームして配布します：', 'colon-predicate'],
  ['scp の段階で死にました:\n', 'colon-predicate'],
  ['少しでも参考になれば幸いです。', 'closer'],
  ['いかがでしたか？', 'closer'],
  [
    'この記事では、AstroブログにJSON-LDを実装する方法を解説します。',
    'preamble',
  ],
  ['本記事では、ベストバイ5選を紹介します。', 'preamble'],
  ['バッテリーは約15時間程度もちます。', 'jyuugen'],
  ['約2年ほど使いました。', 'jyuugen'],
  ['約10分前後かかります。', 'jyuugen'],
  ['キャッシュすることによって速くなります。', 'niyotte'],
];

const MISSES = [
  '設定は次のとおりです。',
  'ラベル: 値',
  'TIME: 12:30',
  'この記事では JSON-LD の実装を扱います。',
  '約15時間もちます。',
  '2時間ほど待ちました。',
  'これによって速くなります。',
  '参考にしたのは公式ドキュメントです。',
  '> — [出典](https://example.com)',
];

const NEUTRAL = fc.string({
  unit: fc.constantFrom(
    '設',
    '定',
    'を',
    '変',
    'え',
    'る',
    '。',
    ' ',
    'a',
    '1',
    '\n',
  ),
});

describe('Japanese style checks', () => {
  it('JS1 (calibration): flags the phrasings found in the posts', () => {
    for (const [text, rule] of HITS) expect(rules(text), text).toContain(rule);
  });

  it('JS2 (calibration): leaves the near misses alone', () => {
    for (const text of MISSES) expect(rules(text), text).toEqual([]);
  });

  it('JS3: neutral prose has no issues', () => {
    fc.assert(fc.property(NEUTRAL, (text) => rules(text).length === 0));
  });

  it('JS4: a hit survives neutral paragraphs around it', () => {
    fc.assert(
      fc.property(
        NEUTRAL,
        fc.constantFrom(...HITS),
        NEUTRAL,
        (before, [hit, rule], after) =>
          rules(`${before}\n\n${hit}\n\n${after}`).includes(rule),
      ),
    );
  });
});
