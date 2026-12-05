import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  HEADING_LIMITS,
  displayWidth,
  extractHeadings,
  findHeadingViolations,
  plainText,
} from './heading-rules';

describe('displayWidth', () => {
  it.each([
    ['あいう', 3],
    ['ABC', 1.65],
    ['５Ｋ', 2],
    ['Valibot 移行で 89% 軽くした', 14.15],
    ['`v.pipe()` を使う', 7.95],
    ['[公式](https://valibot.dev) を読む', 5.55],
  ])('%s is %d wide', (text, width) => {
    expect(displayWidth(text)).toBe(width);
  });

  // Calibration: the heading used on the design canvas fits, the old title does not.
  it('fits the canvas heading and rejects the old title as a heading', () => {
    expect(displayWidth('Valibot 移行で 89% 軽くした')).toBeLessThanOrEqual(
      HEADING_LIMITS.heading,
    );
    expect(
      displayWidth(
        'Cloudflare Workers × Hono プロジェクトで Zod から Valibot に移行してバリデーションのサイズを89%削減した話',
      ),
    ).toBeGreaterThan(HEADING_LIMITS.title);
  });

  // Law: width is additive over concatenation of plain text.
  it('adds up over concatenation', () => {
    const plain = fc.string({
      unit: fc.constantFrom('あ', 'a', '漢', '9', 'Ｂ', '-'),
    });
    fc.assert(
      fc.property(plain, plain, (a, b) => {
        const model = [...a, ...b].reduce(
          (sum, ch) => sum + (['あ', '漢', 'Ｂ'].includes(ch) ? 1 : 0.55),
          0,
        );
        expect(displayWidth(a + b)).toBeCloseTo(model, 1);
      }),
    );
  });
});

describe('plainText', () => {
  it('drops inline markup', () => {
    expect(plainText('**太字** と `code` と [リンク](/x)')).toBe(
      '太字 と code と リンク',
    );
  });
});

describe('extractHeadings', () => {
  it('reads H2 and H3 outside code fences', () => {
    const body = [
      '## はじめに',
      '```md',
      '## コード内',
      '```',
      '### 詳細 ##',
      '#### 深い',
    ].join('\n');
    expect(extractHeadings(body)).toEqual([
      { kind: 'h2', text: 'はじめに' },
      { kind: 'h3', text: '詳細' },
    ]);
  });

  it('keeps a longer fence open until a matching close', () => {
    const body = ['````md', '```', '## まだコード', '````', '## 本文'].join(
      '\n',
    );
    expect(extractHeadings(body)).toEqual([{ kind: 'h2', text: '本文' }]);
  });
});

describe('findHeadingViolations', () => {
  it('passes a post within every limit', () => {
    expect(
      findHeadingViolations({
        title: '短いタイトル',
        heading: '短い見出し',
        body: '## はじめに',
      }),
    ).toEqual([]);
  });

  it('reports each kind with an allow-list key', () => {
    const keys = findHeadingViolations({
      title: 'あ'.repeat(33),
      heading: undefined,
      body: `## ${'い'.repeat(17)}\n### ${'う'.repeat(19)}`,
    }).map((v) => v.key);
    expect(keys).toEqual([
      'title',
      'heading:missing',
      `h2:${'い'.repeat(17)}`,
      `h3:${'う'.repeat(19)}`,
    ]);
  });

  it('accepts exactly the limit and rejects one more', () => {
    const at = (n: number) =>
      findHeadingViolations({ title: 'x', heading: 'あ'.repeat(n), body: '' });
    expect(at(HEADING_LIMITS.heading)).toEqual([]);
    expect(at(HEADING_LIMITS.heading + 1).map((v) => v.key)).toEqual([
      'heading',
    ]);
  });
});
