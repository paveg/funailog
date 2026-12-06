import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { fixNumberSpacing, hasNumberSpacing } from './ja-spacing';

describe('number spacing in Japanese text', () => {
  it('NS1: removes spaces on either side of a number next to Japanese', () => {
    expect(fixNumberSpacing('約 7 時間半止まった')).toBe('約7時間半止まった');
    expect(fixNumberSpacing('サイズを 89% 削減')).toBe('サイズを89%削減');
    expect(fixNumberSpacing('視力 1.5 に')).toBe('視力1.5に');
    expect(fixNumberSpacing('5,700 円')).toBe('5,700円');
    expect(fixNumberSpacing('HTTP 400 で拒否')).toBe('HTTP 400で拒否');
  });

  it('NS2: keeps spaces around Latin words and names that end in digits', () => {
    for (const text of [
      '2. バッテリーが長持ち',
      '12. 手順',
      'Valibot に移行',
      'RMCE-BT2 レビュー',
      'U4025QW を使う',
      'v2 で',
    ]) {
      expect(fixNumberSpacing(text), text).toBe(text);
    }
  });

  it('NS3: is idempotent and only ever removes spaces', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.constantFrom(
            '約',
            ' ',
            '3',
            '7',
            '.',
            '%',
            'a',
            'B',
            '年',
            'で',
            '、',
          ),
        ),
        (chars) => {
          const text = chars.join('');
          const fixed = fixNumberSpacing(text);
          expect(fixNumberSpacing(fixed)).toBe(fixed);
          expect(fixed.replaceAll(' ', '')).toBe(text.replaceAll(' ', ''));
          expect(hasNumberSpacing(fixed)).toBe(false);
        },
      ),
    );
  });
});
