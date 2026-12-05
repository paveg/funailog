import rehypeStringify from 'rehype-stringify';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';

import {
  isNumberCell,
  rehypeFootnotePopovers,
  rehypeQuotes,
  rehypeTables,
} from './rehype-prose';

const render = (markdown: string): string =>
  String(
    unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkRehype)
      .use(rehypeTables)
      .use(rehypeQuotes)
      .use(rehypeFootnotePopovers)
      .use(rehypeStringify)
      .processSync(markdown),
  );

describe('tables', () => {
  it('P1: a two-column table stacks and labels each value', () => {
    const html = render('| 項目 | 値 |\n| --- | --- |\n| 重さ | 1.2kg |');
    expect(html).toContain('<div class="table-wrapper table-stack">');
    expect(html).toContain('<td data-label="項目">重さ</td>');
    expect(html).toContain('<td data-label="値" class="num">1.2kg</td>');
  });

  it('P4: a column right-aligns only when every body cell is a number', () => {
    const html = render(
      '| 名前 | 月額 | 備考 |\n| :-- | :-- | :-- |\n| A | 5,700円 | 約 1 年 |\n| B | -783円 | 42 |',
    );
    expect(html).toContain('<th class="num">月額</th>');
    expect(html).toContain('<td data-label="月額" class="num">5,700円</td>');
    // 備考 mixes text and numbers, so it keeps the author's alignment.
    expect(html).toContain('<th align="left">備考</th>');
    expect(html).not.toContain('data-label="備考" class="num"');
  });

  it('P2: a wider table scrolls in a named, focusable region', () => {
    const html = render('| a | b | c |\n| - | - | - |\n| 1 | x | y |');
    expect(html).toContain(
      '<div class="table-wrapper table-scroll" role="region" tabindex="0" aria-label="表: a、b、c">',
    );
  });

  it('P3: number cells are recognised with units, signs and separators', () => {
    for (const text of [
      '42',
      '1,980円',
      '-3.5%',
      '¥12,800',
      '89 %',
      '2x',
      '120 ms',
    ]) {
      expect(isNumberCell(text), text).toBe(true);
    }
    for (const text of ['v1.2', 'iPhone 15', '約 3 分', '', '3〜5']) {
      expect(isNumberCell(text), text).toBe(false);
    }
  });
});

describe('quotes and callouts', () => {
  it('Q1: [!NOTE] becomes a 補足 callout without the marker', () => {
    const html = render('> [!NOTE]\n> 本文です');
    expect(html).toContain(
      '<aside class="callout callout-note" aria-label="補足">',
    );
    expect(html).toContain(
      '<p class="callout-label" aria-hidden="true">補足</p>',
    );
    expect(html).toContain('本文です');
    expect(html).not.toContain('[!NOTE]');
  });

  it('Q2: [!WARNING] becomes a 注意 callout', () => {
    const html = render('> [!WARNING]\n>\n> 気をつける');
    expect(html).toContain('class="callout callout-warning" aria-label="注意"');
    expect(html).toContain('<p>気をつける</p>');
  });

  it('Q3: other alert kinds stay plain quotes', () => {
    const html = render('> [!TIP]\n> ヒント');
    expect(html).toContain('<blockquote>');
    expect(html).not.toContain('callout');
  });

  it('Q4: a last paragraph starting with an em dash is the source line', () => {
    const html = render('> 引用文\n>\n> — [出典](https://example.com)');
    expect(html).toContain(
      '<p class="quote-source">— <a href="https://example.com">出典</a></p>',
    );
  });

  it('Q5: a one-paragraph quote that starts with a dash is not a source line', () => {
    expect(render('> — 引用文')).not.toContain('quote-source');
  });
});

describe('footnotes', () => {
  it('F1: a reference opens its note in a popover and keeps the back-link target', () => {
    const html = render('本文[^a]。\n\n[^a]: 注の *中身*。');
    expect(html).toContain(
      '<button type="button" id="user-content-fnref-a" class="footnote-ref" popovertarget="fn-popover-a" aria-label="脚注 1">1</button>',
    );
    expect(html).toContain(
      '<span id="fn-popover-a" popover="auto" class="footnote-popover">注の <em>中身</em>。 <a href="#user-content-fn-a" class="footnote-popover-list">脚注一覧</a></span>',
    );
    // The list at the end still links back to the reference.
    expect(html).toContain('href="#user-content-fnref-a"');
  });

  it('F2: the popover holds no block elements, so it is valid inside a paragraph', () => {
    const html = render('本文[^1]\n\n[^1]: 一段落目\n\n    二段落目');
    const popover =
      /<span id="fn-popover-1"[^>]*>(.*?)<\/span>/.exec(html)?.[1] ?? '';
    expect(popover).toContain('一段落目 二段落目');
    expect(popover).not.toMatch(/<p|<div/);
  });
});
