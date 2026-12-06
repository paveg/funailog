import GithubSlugger from 'github-slugger';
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

const FOOTNOTE_FRAGMENT = /^#user-content-fn/;

/** Links to `#fragment` that no heading's id (rehype-slug) matches. */
export const findBrokenFragmentLinks = (tree: Root): ProseWarning[] => {
  const slugger = new GithubSlugger();
  const ids = new Set<string>();
  visitParents(tree, 'heading', (heading) => {
    ids.add(slugger.slug(toString(heading)));
  });
  const broken: ProseWarning[] = [];
  visitParents(tree, 'link', (link) => {
    if (!link.url.startsWith('#') || FOOTNOTE_FRAGMENT.test(link.url)) return;
    const id = decodeURIComponent(link.url.slice(1));
    if (!ids.has(id)) {
      broken.push({
        line: link.position?.start.line ?? 0,
        message: `link to ${link.url} matches no heading`,
      });
    }
  });
  return broken;
};
