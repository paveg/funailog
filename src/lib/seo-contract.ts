import rehypeParse from 'rehype-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

import type { Element, Root } from 'hast';

// SEO contract: read the output other sites depend on (URLs, canonical, OG, feed, sitemap,
// redirects) from a build and compare before and after, so the rewrite cannot break search traffic
// or social previews.

export type PageFacts = {
  canonical?: string;
  title?: string;
  description?: string;
  ogImage?: string;
  ogUrl?: string;
  twitterCard?: string;
  robots?: string;
  alternates: Record<string, string>;
  headingIds: string[];
};

export type Redirect = { to: string; status: number };

export type Snapshot = {
  pages: Record<string, PageFacts>;
  feedGuids: string[];
  sitemapUrls: string[];
  redirects: Record<string, Redirect>;
  files: string[];
};

// Intended changes that may pass (seo-contract.allow.json). A `changed` key is a
// page path, `/path/*` for every page under it, or `*` for every page.
export type Allowance = {
  removed?: string[];
  changed?: Record<string, Array<keyof PageFacts>>;
  redirects?: string[];
};

export type Report = { errors: string[]; warnings: string[] };

const attr = (node: Element, name: string): string | undefined => {
  const value = node.properties[name];
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(' ');
  return undefined;
};

const textOf = (node: Element): string => {
  let text = '';
  visit(node, 'text', (child) => {
    text += child.value;
  });
  return text.trim();
};

const HEADING = /^h[1-6]$/;

export const extractPage = (html: string): PageFacts => {
  const tree = unified().use(rehypeParse).parse(html) as Root;
  const facts: PageFacts = { alternates: {}, headingIds: [] };
  visit(tree, 'element', (node) => {
    if (node.tagName === 'title' && facts.title === undefined) {
      facts.title = textOf(node);
      return;
    }
    if (node.tagName === 'link') {
      const rel = attr(node, 'rel');
      const href = attr(node, 'href');
      if (rel === 'canonical' && href) facts.canonical = href;
      const lang = attr(node, 'hrefLang');
      if (rel === 'alternate' && lang && href) facts.alternates[lang] = href;
      return;
    }
    if (node.tagName === 'meta') {
      const key = attr(node, 'property') ?? attr(node, 'name');
      const content = attr(node, 'content');
      if (content === undefined) return;
      if (key === 'description') facts.description = content;
      if (key === 'og:image') facts.ogImage = content;
      if (key === 'og:url') facts.ogUrl = content;
      if (key === 'twitter:card') facts.twitterCard = content;
      if (key === 'robots') facts.robots = content;
      return;
    }
    if (HEADING.test(node.tagName)) {
      const id = attr(node, 'id');
      if (id) facts.headingIds.push(id);
    }
  });
  return facts;
};

// dist/blog/2026/x/index.html -> /blog/2026/x/, dist/404.html -> /404.html
export const pagePath = (relativeFile: string): string => {
  const file = relativeFile.split('\\').join('/');
  if (file === 'index.html') return '/';
  if (file.endsWith('/index.html'))
    return `/${file.slice(0, -'index.html'.length)}`;
  return `/${file}`;
};

export const extractFeedGuids = (xml: string): string[] =>
  [...xml.matchAll(/<guid[^>]*>([^<]+)<\/guid>/g)].map((m) => m[1]!.trim());

export const extractSitemapUrls = (xml: string): string[] =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!.trim());

export const parseRedirects = (text: string): Record<string, Redirect> => {
  const redirects: Record<string, Redirect> = {};
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    const [from, to, status] = line.split(/\s+/);
    if (!from || !to) continue;
    redirects[from] = { to, status: status ? Number(status) : 302 };
  }
  return redirects;
};

const isPermanent = (r: Redirect): boolean =>
  r.status === 301 || r.status === 308;

// The permanent redirect that covers a removed page, including `/a/*` splats.
export const redirectFor = (
  path: string,
  redirects: Record<string, Redirect>,
): Redirect | undefined => {
  const exact = redirects[path] ?? redirects[path.replace(/\/$/, '')];
  if (exact && isPermanent(exact)) return exact;
  for (const [from, redirect] of Object.entries(redirects)) {
    if (!from.endsWith('/*') || !isPermanent(redirect)) continue;
    if (path.startsWith(from.slice(0, -1))) return redirect;
  }
  return undefined;
};

// Fields whose change breaks outside references: an error unless allowed.
const STRICT: Array<keyof PageFacts> = [
  'canonical',
  'ogImage',
  'ogUrl',
  'robots',
];
// Fields that normal post edits change: shown as warnings only.
const SOFT: Array<keyof PageFacts> = ['title', 'description', 'twitterCard'];

const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

const allowedChanges = (
  path: string,
  changed: Allowance['changed'] = {},
): Set<keyof PageFacts> =>
  new Set(
    Object.entries(changed)
      .filter(([pattern]) =>
        pattern.endsWith('*')
          ? path.startsWith(pattern.slice(0, -1))
          : pattern === path,
      )
      .flatMap(([, keys]) => keys),
  );

export const diffSnapshots = (
  base: Snapshot,
  head: Snapshot,
  allow: Allowance = {},
): Report => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const removedOk = new Set(allow.removed ?? []);

  for (const [path, before] of Object.entries(base.pages)) {
    const after = head.pages[path];
    if (!after) {
      if (removedOk.has(path)) continue;
      const redirect = redirectFor(path, head.redirects);
      if (redirect)
        warnings.push(`${path}: page removed, redirects to ${redirect.to}`);
      else errors.push(`${path}: page removed without a 301 redirect`);
      continue;
    }
    const changedOk = allowedChanges(path, allow.changed);
    for (const key of STRICT) {
      if (same(before[key], after[key]) || changedOk.has(key)) continue;
      errors.push(
        `${path}: ${key} changed from ${String(before[key])} to ${String(after[key])}`,
      );
    }
    for (const key of SOFT) {
      if (same(before[key], after[key])) continue;
      warnings.push(
        `${path}: ${key} changed from ${String(before[key])} to ${String(after[key])}`,
      );
    }
    if (
      !same(before.alternates, after.alternates) &&
      !changedOk.has('alternates')
    ) {
      warnings.push(`${path}: hreflang alternates changed`);
    }
    const lostIds = before.headingIds.filter(
      (id) => !after.headingIds.includes(id),
    );
    if (lostIds.length > 0)
      warnings.push(`${path}: heading anchors gone: #${lostIds.join(', #')}`);
  }

  const headGuids = new Set(head.feedGuids);
  for (const guid of base.feedGuids) {
    if (
      headGuids.has(guid) ||
      removedOk.has(new URL(guid, 'https://x').pathname)
    )
      continue;
    errors.push(
      `rss: item ${guid} is gone or changed its guid (readers would see it as new)`,
    );
  }

  const headUrls = new Set(head.sitemapUrls);
  for (const url of base.sitemapUrls) {
    if (headUrls.has(url) || removedOk.has(new URL(url).pathname)) continue;
    errors.push(`sitemap: ${url} is gone`);
  }

  const redirectsOk = new Set(allow.redirects ?? []);
  for (const [from, before] of Object.entries(base.redirects)) {
    const after = head.redirects[from];
    if (same(before, after) || redirectsOk.has(from)) continue;
    errors.push(
      after
        ? `_redirects: ${from} now goes to ${after.to} ${after.status} (was ${before.to} ${before.status})`
        : `_redirects: ${from} → ${before.to} was removed`,
    );
  }

  const headFiles = new Set(head.files);
  for (const file of base.files) {
    if (headFiles.has(file) || removedOk.has(file)) continue;
    errors.push(`${file}: file is gone`);
  }

  return { errors, warnings };
};
