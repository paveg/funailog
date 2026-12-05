import { toString } from 'hast-util-to-string';
import { visit } from 'unist-util-visit';

import type { Element, ElementContent, Root } from 'hast';
import type { Plugin } from 'unified';

// Body parts for articles (tables, quotes, callouts, footnotes).
// Every part works without JavaScript; prose.css styles the classes set here.

const isElement = (node: unknown, tagName?: string): node is Element =>
  typeof node === 'object' &&
  node !== null &&
  (node as Element).type === 'element' &&
  (tagName === undefined || (node as Element).tagName === tagName);

const elementChildren = (node: Element): Element[] =>
  node.children.filter((child): child is Element => isElement(child));

const addClass = (node: Element, name: string) => {
  const current = node.properties.className;
  const list = Array.isArray(current) ? current.map(String) : [];
  node.properties.className = [...list, name];
};

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

// A cell that holds only a number (with an optional sign, currency and unit)
// is right-aligned so digits line up.
const NUMBER_CELL =
  /^[-+±]?[¥$€]?\d[\d,]*(?:\.\d+)?\s*(?:%|円|ms|s|秒|分|時間|KB|MB|GB|TB|kg|g|km|m|mm|W|件|個|回|倍|x|×)?$/i;

export const isNumberCell = (text: string): boolean =>
  NUMBER_CELL.test(text.trim());

const rows = (table: Element): Element[] => {
  const result: Element[] = [];
  visit(table, 'element', (node) => {
    if (node.tagName === 'tr') result.push(node);
  });
  return result;
};

export const columnCount = (table: Element): number =>
  Math.max(
    0,
    ...rows(table).map(
      (row) =>
        elementChildren(row).filter(
          (cell) => cell.tagName === 'th' || cell.tagName === 'td',
        ).length,
    ),
  );

/**
 * Two-column tables stack as label/value pairs on a phone (`table-stack`).
 * Wider tables scroll sideways in a focusable region with a sticky first
 * column (`table-scroll`). All-number columns get `num`.
 */
export const rehypeTables: Plugin<[], Root> = () => (tree) => {
  visit(tree, 'element', (node, index, parent) => {
    if (node.tagName !== 'table' || index === undefined || !parent) return;

    const allRows = rows(node);
    const headerCells = allRows[0]
      ? elementChildren(allRows[0]).filter((cell) => cell.tagName === 'th')
      : [];
    const labels = headerCells.map((cell) => toString(cell).trim());

    const bodyCells = allRows.map((row) =>
      elementChildren(row).filter((cell) => cell.tagName === 'td'),
    );
    for (const cells of bodyCells) {
      cells.forEach((cell, column) => {
        const label = labels[column];
        if (label) cell.properties.dataLabel = label;
      });
    }

    // A column right-aligns only when every body cell in it is a number, so
    // a column never mixes alignments. This overrides the Markdown alignment
    // (`:--`), which authors often set by habit.
    labels.forEach((_, column) => {
      const cells = bodyCells.flatMap((row) => row[column] ?? []);
      if (
        cells.length === 0 ||
        !cells.every((cell) => isNumberCell(toString(cell)))
      ) {
        return;
      }
      for (const cell of [headerCells[column], ...cells]) {
        if (!cell) continue;
        addClass(cell, 'num');
        delete cell.properties.style;
        delete cell.properties.align;
      }
    });

    const stacked = columnCount(node) <= 2;
    const wrapper: Element = {
      type: 'element',
      tagName: 'div',
      properties: stacked
        ? { className: ['table-wrapper', 'table-stack'] }
        : {
            className: ['table-wrapper', 'table-scroll'],
            // A scrolling region must be reachable by keyboard (WCAG 2.1.1)
            // and named for screen readers.
            role: 'region',
            tabIndex: 0,
            ariaLabel: labels.length > 0 ? `表: ${labels.join('、')}` : '表',
          },
      children: [node],
    };
    parent.children[index] = wrapper;
    return 'skip';
  });
};

// ---------------------------------------------------------------------------
// Quotes and callouts
// ---------------------------------------------------------------------------

const CALLOUTS = {
  NOTE: { className: 'callout-note', label: '補足' },
  WARNING: { className: 'callout-warning', label: '注意' },
} as const;

const CALLOUT_MARKER = /^\[!(NOTE|WARNING)\][ \t]*\n?/;

const firstParagraph = (node: Element): Element | undefined =>
  elementChildren(node).find((child) => child.tagName === 'p');

/** Removes the `[!NOTE]` marker; returns the callout kind it named. */
const takeCalloutMarker = (
  blockquote: Element,
): keyof typeof CALLOUTS | undefined => {
  const paragraph = firstParagraph(blockquote);
  const text = paragraph?.children[0];
  if (!paragraph || text?.type !== 'text') return undefined;
  const match = CALLOUT_MARKER.exec(text.value);
  if (!match?.[1]) return undefined;
  text.value = text.value.slice(match[0].length);
  if (text.value === '') paragraph.children.shift();
  const next = paragraph.children[0];
  if (isElement(next, 'br')) paragraph.children.shift();
  if (paragraph.children.length === 0) {
    blockquote.children.splice(blockquote.children.indexOf(paragraph), 1);
  }
  return match[1] as keyof typeof CALLOUTS;
};

const QUOTE_SOURCE = /^[—―]\s*/;

/**
 * `> [!NOTE]` and `> [!WARNING]` (GitHub's alert syntax) become 補足 and 注意
 * callouts; no other kinds exist. In a plain quote, a last paragraph that
 * starts with "— " is the source line.
 */
export const rehypeQuotes: Plugin<[], Root> = () => (tree) => {
  visit(tree, 'element', (node, index, parent) => {
    if (node.tagName !== 'blockquote' || index === undefined || !parent) return;

    const kind = takeCalloutMarker(node);
    if (kind) {
      const { className, label } = CALLOUTS[kind];
      parent.children[index] = {
        type: 'element',
        tagName: 'aside',
        properties: { className: ['callout', className], ariaLabel: label },
        children: [
          {
            type: 'element',
            tagName: 'p',
            properties: { className: ['callout-label'], ariaHidden: 'true' },
            children: [{ type: 'text', value: label }],
          },
          ...node.children,
        ],
      };
      return 'skip';
    }

    const paragraphs = elementChildren(node).filter((c) => c.tagName === 'p');
    const last = paragraphs[paragraphs.length - 1];
    const first = last?.children[0];
    if (
      last &&
      paragraphs.length > 1 &&
      first?.type === 'text' &&
      QUOTE_SOURCE.test(first.value)
    ) {
      addClass(last, 'quote-source');
    }
    return undefined;
  });
};

// ---------------------------------------------------------------------------
// Footnotes
// ---------------------------------------------------------------------------

const FOOTNOTE_PREFIX = '#user-content-fn-';

/** Inline content of a footnote definition, without its back links. */
const footnoteContent = (item: Element): ElementContent[] => {
  const parts: ElementContent[] = [];
  for (const child of elementChildren(item)) {
    const inline = (child.tagName === 'p' ? child.children : [child]).filter(
      (node) =>
        !(isElement(node, 'a') && 'dataFootnoteBackref' in node.properties),
    );
    if (parts.length > 0) parts.push({ type: 'text', value: ' ' });
    parts.push(...inline);
  }
  // Drop the space remark leaves before the removed back link.
  const tail = parts[parts.length - 1];
  if (tail?.type === 'text') tail.value = tail.value.trimEnd();
  return parts;
};

/**
 * Each footnote reference becomes a button that opens the note in place
 * (HTML popover: no JavaScript, light dismiss, Esc closes). The list at the
 * end of the article stays, and its back links still land on the reference.
 */
export const rehypeFootnotePopovers: Plugin<[], Root> = () => (tree) => {
  const definitions = new Map<string, Element>();
  visit(tree, 'element', (node) => {
    if (node.tagName === 'li' && typeof node.properties.id === 'string') {
      definitions.set(node.properties.id, node);
    }
  });

  visit(tree, 'element', (node, index, parent) => {
    if (
      node.tagName !== 'a' ||
      !('dataFootnoteRef' in node.properties) ||
      index === undefined ||
      !parent
    ) {
      return;
    }
    const href = String(node.properties.href ?? '');
    if (!href.startsWith(FOOTNOTE_PREFIX)) return;
    const definition = definitions.get(href.slice(1));
    if (!definition) return;

    const number = toString(node);
    const popoverId = `fn-popover-${href.slice(FOOTNOTE_PREFIX.length)}`;
    parent.children.splice(
      index,
      1,
      {
        type: 'element',
        tagName: 'button',
        properties: {
          type: 'button',
          id: node.properties.id,
          className: ['footnote-ref'],
          popoverTarget: popoverId,
          ariaLabel: `脚注 ${number}`,
        },
        children: [{ type: 'text', value: number }],
      },
      {
        type: 'element',
        tagName: 'span',
        properties: {
          id: popoverId,
          popover: 'auto',
          className: ['footnote-popover'],
        },
        children: [
          ...structuredClone(footnoteContent(definition)),
          { type: 'text', value: ' ' },
          {
            type: 'element',
            tagName: 'a',
            properties: { href, className: ['footnote-popover-list'] },
            children: [{ type: 'text', value: '脚注一覧' }],
          },
        ],
      },
    );
    return index + 2;
  });
};
