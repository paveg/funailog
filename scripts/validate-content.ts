#!/usr/bin/env bun

import { readFileSync, existsSync } from 'node:fs';
import { globSync } from 'node:fs';
import { resolve, relative } from 'node:path';

import { parse as parseYAML } from 'yaml';

import { CATEGORIES } from '../src/config/site';
import { aiFieldError } from '../src/lib/ai-disclosure';
import {
  checkInternalLink,
  findDisclosures,
  type DisclosureLabel,
} from '../src/lib/content-checks';
import { findHeadingViolations } from '../src/lib/heading-rules';
import { hasNumberSpacing } from '../src/lib/ja-spacing';
import { findJaStyleIssues } from '../src/lib/ja-style';
import { findKatakanaTerms } from '../src/lib/ja-terms';
import { isLive } from '../src/lib/posts';
import {
  findBrokenFragmentLinks,
  findProseWarnings,
  findUnknownCallouts,
} from '../src/lib/prose-checks';
import { CALLOUTS } from '../src/lib/rehype-prose';
import { isRemoteImage } from '../src/lib/remote-images';
import { tagProblems } from '../src/lib/tags';
import { isTopic, TOPIC_IDS } from '../src/lib/topics';

// ── Frontmatter schema ──────────────────────────────────────────────

const VALID_CATEGORIES = new Set<string>(CATEGORIES);

type FrontmatterError = {
  field: string;
  message: string;
};

function validateFrontmatter(
  data: Record<string, unknown>,
): FrontmatterError[] {
  const errors: FrontmatterError[] = [];

  // Required string fields
  for (const field of ['title', 'description']) {
    if (typeof data[field] !== 'string' || data[field] === '') {
      errors.push({ field, message: `required (string)` });
    }
  }

  if (data.heading !== undefined && typeof data.heading !== 'string') {
    errors.push({ field: 'heading', message: 'must be a string' });
  }

  // published: required date
  if (data.published == null) {
    errors.push({ field: 'published', message: 'required (date)' });
  } else if (
    !(data.published instanceof Date) &&
    isNaN(Date.parse(String(data.published)))
  ) {
    errors.push({
      field: 'published',
      message: `invalid date: ${data.published}`,
    });
  }

  // isPublished: required boolean
  if (typeof data.isPublished !== 'boolean') {
    errors.push({ field: 'isPublished', message: 'required (boolean)' });
  }

  // category: optional but must be valid enum
  if (data.category != null && !VALID_CATEGORIES.has(String(data.category))) {
    errors.push({
      field: 'category',
      message: `invalid: "${data.category}" (valid: ${[...VALID_CATEGORIES].join(', ')})`,
    });
  }

  const published =
    data.published instanceof Date
      ? data.published
      : new Date(String(data.published));
  if (!isNaN(published.getTime())) {
    if (!isTopic(data.topic)) {
      errors.push({
        field: 'topic',
        message: `required, one of ${TOPIC_IDS.join(', ')} (src/lib/topics.ts)`,
      });
    }
    const aiError = aiFieldError(data.ai, published);
    if (aiError) errors.push({ field: 'ai', message: aiError });
  }

  // tags: optional but must be string array
  if (data.tags != null) {
    if (!Array.isArray(data.tags)) {
      errors.push({ field: 'tags', message: 'must be an array of strings' });
    } else if (data.tags.some((t: unknown) => typeof t !== 'string')) {
      errors.push({ field: 'tags', message: 'all items must be strings' });
    }
  }

  return errors;
}

// ── Frontmatter extraction ──────────────────────────────────────────

function extractFrontmatter(content: string): {
  data: Record<string, unknown> | null;
  body: string;
  error?: string;
} {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) {
    return { data: null, body: content, error: 'No frontmatter found' };
  }

  try {
    const data = parseYAML(match[1]) as Record<string, unknown>;
    const body = content.slice(match[0].length).trimStart();
    return { data, body };
  } catch (e) {
    return {
      data: null,
      body: content,
      error: `YAML parse error: ${e instanceof Error ? e.message : e}`,
    };
  }
}

// ── Broken emphasis detection ───────────────────────────────────────

type EmphasisIssue = {
  line: number;
  excerpt: string;
};

async function findBrokenEmphasis(mdxBody: string): Promise<EmphasisIssue[]> {
  const { unified } = await import('unified');
  const remarkParse = (await import('remark-parse')).default;
  const remarkMdx = (await import('remark-mdx')).default;
  const remarkGfm = (await import('remark-gfm')).default;

  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMdx);

  let tree;
  try {
    tree = processor.parse(mdxBody);
  } catch {
    // MDX parse errors are reported separately
    return [];
  }

  const issues: EmphasisIssue[] = [];

  function walk(node: {
    type: string;
    value?: string;
    position?: { start: { line: number } };
    children?: unknown[];
  }) {
    if (node.type === 'text' && node.value && /\*{2,}/.test(node.value)) {
      issues.push({
        line: node.position?.start?.line ?? 0,
        excerpt: node.value.trim().slice(0, 80),
      });
    }
    if (node.children) {
      for (const child of node.children) {
        walk(child as typeof node);
      }
    }
  }

  walk(tree as unknown as Parameters<typeof walk>[0]);
  return issues;
}

// ── MDX parse check ─────────────────────────────────────────────────

async function checkMdxParse(mdxBody: string): Promise<string | null> {
  const { unified } = await import('unified');
  const remarkParse = (await import('remark-parse')).default;
  const remarkMdx = (await import('remark-mdx')).default;

  const processor = unified().use(remarkParse).use(remarkMdx);

  try {
    processor.parse(mdxBody);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

// ── Internal links ──────────────────────────────────────────────────

const KNOWN_ROUTES = new Set([
  '/',
  '/blog',
  '/blog/archive',
  '/blog/tags',
  '/blog/categories',
  '/blog/series',
  '/rss.xml',
  '/llms.txt',
]);
const KNOWN_ROUTE_PREFIXES = [
  '/blog/tags/',
  '/blog/categories/',
  '/blog/series/',
  '/demos/',
  '/api/',
];

function isKnownRoute(path: string): boolean {
  return (
    KNOWN_ROUTES.has(path) ||
    KNOWN_ROUTE_PREFIXES.some((prefix) => path.startsWith(prefix)) ||
    existsSync(`src/content/page${path}.mdx`) ||
    existsSync(`public${path}`)
  );
}

/** Scheduled posts (future `published`) count as drafts until their day: links to them would 404. */
function isLiveFrontmatter(data: Record<string, unknown> | null | undefined) {
  if (data?.isPublished !== true) return false;
  const published =
    data.published instanceof Date
      ? data.published
      : new Date(String(data.published));
  return (
    !isNaN(published.getTime()) && isLive({ isPublished: true, published })
  );
}

function loadPostIds() {
  const publishedPosts = new Set<string>();
  const draftPosts = new Set<string>();
  for (const file of globSync('src/content/blog/*/*.mdx')) {
    const postId = file
      .replace(/^src\/content\/blog\//, '')
      .replace(/\.mdx$/, '');
    const { data } = extractFrontmatter(readFileSync(file, 'utf-8'));
    (isLiveFrontmatter(data) ? publishedPosts : draftPosts).add(postId);
  }
  return { publishedPosts, draftPosts };
}

const postIds = loadPostIds();

const allTags = globSync('src/content/blog/*/*.mdx').flatMap((file) => {
  const { data } = extractFrontmatter(readFileSync(file, 'utf-8'));
  return Array.isArray(data?.tags) ? data.tags.map(String) : [];
});

// The allow list holds only posts that predate the heading rules (PR #243).
const HEADING_RULES_SINCE = new Date('2026-12-05');

const headingAllowList: Record<string, string[]> = JSON.parse(
  readFileSync('heading-rules.allow.json', 'utf-8'),
);

// Posts published before the style checks only warn, so the backlog never fails CI.
const JA_STYLE_SINCE = new Date('2026-12-06');

/** Paragraphs outside quotes, as plain text, for the japanese-writing style checks. */
async function findJaStyleIssuesInBody(mdxBody: string) {
  const tree = await parseMdx(mdxBody);
  if (!tree) return [];
  const { toString } = await import('mdast-util-to-string');
  const { visitParents } = await import('unist-util-visit-parents');
  const found: { line: number; text: string }[] = [];
  visitParents(tree, 'paragraph', (node, ancestors) => {
    if (ancestors.some((a) => a.type === 'blockquote')) return;
    for (const { rule, match, message } of findJaStyleIssues(toString(node))) {
      found.push({
        line: node.position?.start.line ?? 0,
        text: `${rule} "${match}": ${message}`,
      });
    }
  });
  return found;
}

async function findJaTextIssues(mdxBody: string) {
  const { unified } = await import('unified');
  const remarkParse = (await import('remark-parse')).default;
  const remarkMdx = (await import('remark-mdx')).default;
  const remarkGfm = (await import('remark-gfm')).default;
  const { visit } = await import('unist-util-visit');
  const found: { line: number; text: string }[] = [];
  try {
    const tree = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMdx)
      .parse(mdxBody);
    visit(tree, 'text', (node, _index, parent) => {
      if (parent?.type === 'link' && parent.url === node.value) return;
      if (hasNumberSpacing(node.value)) {
        found.push({
          line: node.position?.start.line ?? 0,
          text: `number spacing: "${node.value.slice(0, 40)}" (bun run fix:ja)`,
        });
      }
      for (const { found: term, canonical } of findKatakanaTerms(node.value)) {
        found.push({
          line: node.position?.start.line ?? 0,
          text: `write ${canonical}, not ${term} (bun run fix:ja)`,
        });
      }
    });
  } catch {
    // MDX parse errors are reported separately
  }
  return found;
}

async function parseMdx(mdxBody: string) {
  const { unified } = await import('unified');
  const remarkParse = (await import('remark-parse')).default;
  const remarkMdx = (await import('remark-mdx')).default;
  const remarkGfm = (await import('remark-gfm')).default;
  try {
    return unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMdx)
      .parse(mdxBody);
  } catch {
    return undefined;
  }
}

async function findRemoteImages(mdxBody: string) {
  const { unified } = await import('unified');
  const remarkParse = (await import('remark-parse')).default;
  const remarkMdx = (await import('remark-mdx')).default;
  const remarkGfm = (await import('remark-gfm')).default;
  const { visit } = await import('unist-util-visit');
  const found: { line: number; url: string }[] = [];
  try {
    const tree = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMdx)
      .parse(mdxBody);
    visit(tree, 'image', (node) => {
      if (isRemoteImage(node.url)) {
        found.push({ line: node.position?.start.line ?? 0, url: node.url });
      }
    });
  } catch {
    // MDX parse errors are reported separately
  }
  return found;
}

async function findLinkUrls(mdxBody: string): Promise<string[]> {
  const { unified } = await import('unified');
  const remarkParse = (await import('remark-parse')).default;
  const remarkMdx = (await import('remark-mdx')).default;
  const remarkGfm = (await import('remark-gfm')).default;

  let tree;
  try {
    tree = unified()
      .use(remarkParse)
      .use(remarkGfm)
      .use(remarkMdx)
      .parse(mdxBody);
  } catch {
    // MDX parse errors are reported separately
    return [];
  }

  const urls: string[] = [];

  function walk(node: {
    type: string;
    url?: string;
    name?: string;
    attributes?: { name?: string; value?: unknown }[];
    children?: unknown[];
  }) {
    if ((node.type === 'link' || node.type === 'definition') && node.url) {
      urls.push(node.url);
    }
    if (node.name === 'a') {
      const href = node.attributes?.find(
        (attribute) => attribute.name === 'href',
      )?.value;
      if (typeof href === 'string') {
        urls.push(href);
      }
    }
    for (const child of node.children ?? []) {
      walk(child as typeof node);
    }
  }

  walk(tree as unknown as Parameters<typeof walk>[0]);
  return urls;
}

// ── Disclosure ──────────────────────────────────────────────────────

// この検査より前からある記述。本人が確認して残すと決めたものだけを足す。
const DISCLOSURE_ALLOWED: Record<string, DisclosureLabel[]> = {
  'src/content/blog/2023/popular-articles-with-google-analytics-4.mdx': [
    'メールアドレス',
  ],
};

// ── Main ────────────────────────────────────────────────────────────

type FileResult = {
  file: string;
  errors: string[];
  warnings: string[];
};

async function validateFile(filePath: string): Promise<FileResult> {
  const rel = relative(process.cwd(), filePath);
  const result: FileResult = { file: rel, errors: [], warnings: [] };

  if (!existsSync(filePath)) {
    result.errors.push('File not found');
    return result;
  }

  const content = readFileSync(filePath, 'utf-8');

  // 1. Frontmatter
  const { data, body, error: fmError } = extractFrontmatter(content);
  if (fmError) {
    result.errors.push(`frontmatter: ${fmError}`);
  }
  if (data) {
    const fmErrors = validateFrontmatter(data);
    for (const e of fmErrors) {
      result.errors.push(`frontmatter.${e.field}: ${e.message}`);
    }
  }

  // 2. MDX parse
  const parseError = await checkMdxParse(body);
  if (parseError) {
    result.errors.push(`MDX parse error: ${parseError}`);
  }

  // 3. Broken emphasis
  for (const { line, message } of findUnknownCallouts(
    body,
    Object.keys(CALLOUTS),
  )) {
    result.errors.push(`line ~${line}: ${message}`);
  }

  for (const [card] of body.matchAll(/<AffiliateCard[\s\S]*?\/>/g)) {
    if (/\bprice\s*:/.test(card)) {
      result.errors.push(
        'AffiliateCard: remove the typed price; prices come from the shop APIs at build time',
      );
    }
  }

  const emphasisIssues = await findBrokenEmphasis(body);
  for (const issue of emphasisIssues) {
    result.errors.push(
      `broken emphasis at line ~${issue.line}: literal "**" found in text → "${issue.excerpt}"`,
    );
  }

  if (data && typeof data.title === 'string') {
    const postId = rel
      .replace(/^src\/content\/blog\//, '')
      .replace(/\.mdx$/, '');
    const allowed = new Set(headingAllowList[postId] ?? []);
    if (
      allowed.size > 0 &&
      new Date(String(data.published)) >= HEADING_RULES_SINCE
    ) {
      result.errors.push(
        'heading-rules.allow.json lists a post published after the heading rules; fix its headings instead',
      );
    }
    const found = findHeadingViolations({
      title: data.title,
      heading: typeof data.heading === 'string' ? data.heading : undefined,
      body,
    });
    for (const v of found) {
      if (!allowed.has(v.key))
        result.errors.push(`heading rules: ${v.message}`);
    }
    const foundKeys = new Set(found.map((v) => v.key));
    for (const key of allowed) {
      if (!foundKeys.has(key)) {
        result.warnings.push(
          `heading-rules.allow.json: "${key}" no longer applies; remove it`,
        );
      }
    }
  }

  for (const key of ['title', 'heading', 'description'] as const) {
    const value = data?.[key];
    if (typeof value === 'string' && hasNumberSpacing(value)) {
      result.errors.push(
        `number spacing in ${key}: "${value}" (bun run fix:ja)`,
      );
    }
  }
  const proseFields = [
    ...(['title', 'heading', 'description'] as const).map((key) => data?.[key]),
    ...(Array.isArray(data?.tags) ? data.tags : []),
  ].filter((value): value is string => typeof value === 'string');
  for (const value of proseFields) {
    for (const { found, canonical } of findKatakanaTerms(value)) {
      result.errors.push(
        `frontmatter: write ${canonical}, not ${found} (bun run fix:ja)`,
      );
    }
  }
  for (const problem of tagProblems(
    Array.isArray(data?.tags) ? data.tags.map(String) : [],
    allTags,
  )) {
    result.errors.push(`frontmatter: ${problem}`);
  }
  for (const { line, text } of await findJaTextIssues(body)) {
    result.errors.push(`line ~${line}: ${text}`);
  }

  const styleTarget =
    data && new Date(String(data.published)) >= JA_STYLE_SINCE
      ? result.errors
      : result.warnings;
  for (const { line, text } of await findJaStyleIssuesInBody(body)) {
    styleTarget.push(`line ~${line}: ${text}`);
  }

  for (const { line, url } of await findRemoteImages(body)) {
    result.errors.push(
      `remote image at line ~${line}: ${url} (put it in src/assets)`,
    );
  }

  const tree = await parseMdx(body);
  for (const { line, message } of tree ? findProseWarnings(tree) : []) {
    result.warnings.push(`prose at line ~${line}: ${message}`);
  }
  for (const { line, message } of tree ? findBrokenFragmentLinks(tree) : []) {
    result.errors.push(`line ~${line}: ${message}`);
  }

  // 4. Internal links
  for (const url of await findLinkUrls(body)) {
    const linkError = checkInternalLink(url, {
      ...postIds,
      isSourcePublished: isLiveFrontmatter(data),
      isKnownRoute,
    });
    if (linkError) {
      result.errors.push(`internal link: ${linkError}`);
    }
  }

  // 5. Disclosure
  for (const { label, line, match } of findDisclosures(content)) {
    if (!DISCLOSURE_ALLOWED[rel]?.includes(label)) {
      result.errors.push(`disclosure at line ${line}: ${label} → "${match}"`);
    }
  }

  // 6. Open review notes block publishing
  if (data?.isPublished === true) {
    body.split('\n').forEach((text, i) => {
      if (/\{\/\*\s*要確認/.test(text)) {
        result.errors.push(
          `line ~${i + 1}: resolve {/* 要確認 */} before isPublished: true`,
        );
      }
    });
  }

  return result;
}

async function main() {
  const args = process.argv.slice(2);

  let files: string[];
  if (args.length > 0) {
    // Specific files passed as arguments
    files = args.map((f) => resolve(f));
  } else {
    // All blog MDX files
    files = globSync('src/content/blog/**/*.mdx').map((f) => resolve(f));
  }

  if (files.length === 0) {
    console.log('No MDX files to validate.');
    process.exit(0);
  }

  let hasErrors = false;
  let totalErrors = 0;
  let totalWarnings = 0;

  for (const file of files) {
    const result = await validateFile(file);
    totalErrors += result.errors.length;
    totalWarnings += result.warnings.length;

    if (result.errors.length > 0 || result.warnings.length > 0) {
      console.log(`\n${result.file}`);
      for (const e of result.errors) {
        console.log(`  ✗ ${e}`);
        hasErrors = true;
      }
      for (const w of result.warnings) {
        console.log(`  ⚠ ${w}`);
      }
    }
  }

  console.log(
    `\nValidated ${files.length} file(s): ${totalErrors} error(s), ${totalWarnings} warning(s)`,
  );

  if (hasErrors) {
    process.exit(1);
  }
}

main();
