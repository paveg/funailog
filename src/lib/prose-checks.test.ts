import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { describe, expect, it } from 'vitest';

import {
  MAX_CELL_WIDTH,
  findBrokenFragmentLinks,
  findProseWarnings,
  findUnknownCallouts,
} from './prose-checks';
import { CALLOUTS } from './rehype-prose';

const warnings = (markdown: string) =>
  findProseWarnings(unified().use(remarkParse).use(remarkGfm).parse(markdown));

describe('prose checks', () => {
  it('PC1: two list levels pass, a third warns once with its line', () => {
    expect(warnings('- a\n  - b')).toEqual([]);
    const found = warnings('- a\n  - b\n    - c\n      - d');
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ line: 3 });
  });

  it('PC2: ordered and bullet lists count together', () => {
    expect(warnings('1. a\n   - b\n     1. c')).toHaveLength(1);
  });

  it('PC3: a table cell warns only past the width limit', () => {
    const at = 'あ'.repeat(MAX_CELL_WIDTH);
    const over = `${at}あ`;
    expect(warnings(`| h |\n| - |\n| ${at} |`)).toEqual([]);
    const found = warnings(`| h |\n| - |\n| ${over} |`);
    expect(found).toHaveLength(1);
    expect(found[0]?.message).toContain('43 units');
  });

  it('PC4: only the callout kinds rehype-prose renders pass', () => {
    const kinds = Object.keys(CALLOUTS);
    expect(
      findUnknownCallouts('> [!NOTE]\n> ok\n\n> [!WARNING]\n> ok', kinds),
    ).toEqual([]);
    expect(findUnknownCallouts('text\n> [!TIP]\n> no', kinds)).toEqual([
      {
        line: 2,
        message: 'callout [!TIP] is not rendered; use [!NOTE] or [!WARNING]',
      },
    ]);
  });

  it('PC5: a #fragment link must match a heading id', () => {
    const tree = (markdown: string) =>
      unified().use(remarkParse).use(remarkGfm).parse(markdown);
    expect(
      findBrokenFragmentLinks(
        tree('## サーバー構成 3 台\n\n[見る](#サーバー構成-3-台)'),
      ),
    ).toEqual([]);
    expect(
      findBrokenFragmentLinks(tree('## サーバー構成\n\n[見る](#サーバ構成)')),
    ).toEqual([{ line: 3, message: 'link to #サーバ構成 matches no heading' }]);
  });
});
