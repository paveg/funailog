// Fixes Japanese prose in posts: removes spaces between numbers and Japanese
// text (src/lib/ja-spacing.ts) and gives katakana terms one spelling
// (src/lib/ja-terms.ts). Prose only: code, inline code and JSX are left alone.
// Usage: bun scripts/fix-ja.ts [files...]
import { globSync, readFileSync, writeFileSync } from 'node:fs';

import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

import { fixNumberSpacing } from '../src/lib/ja-spacing';
import { fixKatakanaTerms } from '../src/lib/ja-terms';

const fixJa = (text: string): string =>
  fixKatakanaTerms(fixNumberSpacing(text));

// Lines of the frontmatter that hold prose: title, heading, description and tags
// (the only list in post frontmatter).
const FRONTMATTER_LINES = [
  'title:',
  'heading:',
  'description:',
  'tags:',
  '  - ',
];

const files = process.argv.slice(2);
const targets =
  files.length > 0 ? files : globSync('src/content/blog/**/*.mdx');
let changed = 0;

for (const file of targets) {
  const source = readFileSync(file, 'utf8');
  const match = /^---\n[\s\S]*?\n---\n/.exec(source);
  const head = match?.[0] ?? '';
  let body = source.slice(head.length);

  const edits: { start: number; end: number; value: string }[] = [];
  const tree = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMdx)
    .parse(body);
  visit(tree, 'text', (node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    const raw = body.slice(start, end);
    const fixed = fixJa(raw);
    if (fixed !== raw) edits.push({ start, end, value: fixed });
  });
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    body = body.slice(0, edit.start) + edit.value + body.slice(edit.end);
  }

  const fixedHead = head
    .split('\n')
    .map((line) =>
      FRONTMATTER_LINES.some((prefix) => line.startsWith(prefix))
        ? fixJa(line)
        : line,
    )
    .join('\n');

  const result = fixedHead + body;
  if (result !== source) {
    writeFileSync(file, result);
    changed++;
  }
}
console.log(`fixed ${changed} file(s)`);
