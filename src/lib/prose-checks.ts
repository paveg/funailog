import { toString } from 'mdast-util-to-string';
import { visitParents } from 'unist-util-visit-parents';

import { displayWidth } from './heading-rules';

import type { Root } from 'mdast';

/** Lists nest at most two levels; a third level is hard to follow on a phone. */
export const MAX_LIST_DEPTH = 2;

/**
 * A wide-table cell is 14em wide (prose.css), about 14 full-width characters
 * a line. Over three lines, the row gets taller than a phone screen allows
 * to compare comfortably, so the cell should move into the body text.
 */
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
