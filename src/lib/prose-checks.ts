import { toString } from 'mdast-util-to-string';
import { visitParents } from 'unist-util-visit-parents';

import { displayWidth } from './heading-rules';

import type { Root } from 'mdast';

export const MAX_LIST_DEPTH = 2;

export const MAX_CELL_WIDTH = 42;

export type ProseWarning = { line: number; message: string };

export const findProseWarnings = (tree: Root): ProseWarning[] => {
  const warnings: ProseWarning[] = [];

  visitParents(tree, (node, ancestors) => {
    const line = node.position?.start.line ?? 0;
    if (node.type === 'list') {
      const depth = ancestors.filter((a) => a.type === 'list').length + 1;
      if (depth === MAX_LIST_DEPTH + 1) {
        warnings.push({
          line,
          message: `list nested ${depth} levels deep (at most ${MAX_LIST_DEPTH})`,
        });
      }
    }
    if (node.type === 'tableCell') {
      const width = displayWidth(toString(node));
      if (width > MAX_CELL_WIDTH) {
        warnings.push({
          line,
          message: `table cell is ${width} units wide (at most ${MAX_CELL_WIDTH}); move the detail into the text`,
        });
      }
    }
  });

  return warnings;
};

const CALLOUT = /^>\s*\[!([A-Za-z]+)\]/;

/** Lines that open a callout of a kind rehype-prose does not render (only NOTE and WARNING). */
export const findUnknownCallouts = (
  markdown: string,
  kinds: readonly string[],
): ProseWarning[] =>
  markdown.split('\n').flatMap((text, index) => {
    const kind = CALLOUT.exec(text)?.[1];
    return kind && !kinds.includes(kind)
      ? [
          {
            line: index + 1,
            message: `callout [!${kind}] is not rendered; use [!${kinds.join('] or [!')}]`,
          },
        ]
      : [];
  });
