import { describe, expect, it } from 'vitest';

import {
  diffSnapshots,
  extractFeedGuids,
  extractPage,
  extractSitemapUrls,
  pagePath,
  parseRedirects,
  redirectFor,
  type PageFacts,
  type Snapshot,
} from './seo-contract';

const HTML = `<!doctype html><html><head>
<title>記事タイトル | フナイログ</title>
<meta name="description" content="説明">
<link rel="canonical" href="https://www.funailog.com/blog/2026/a/">
<link rel="alternate" hreflang="ja" href="https://www.funailog.com/blog/2026/a/">
<meta property="og:image" content="https://www.funailog.com/api/og/article/blog/2026/a.png">
<meta property="og:url" content="https://www.funailog.com/blog/2026/a/">
<meta name="twitter:card" content="summary_large_image">
</head><body><h1>見出し</h1><h2 id="intro">はじめに</h2><h3 id="detail">詳細</h3></body></html>`;

const page = (overrides: Partial<PageFacts> = {}): PageFacts => ({
  canonical: 'https://www.funailog.com/blog/2026/a/',
  ogImage: 'https://www.funailog.com/api/og/article/blog/2026/a.png',
  title: 'A',
  alternates: {},
  headingIds: ['intro'],
  ...overrides,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  pages: { '/blog/2026/a/': page() },
  feedGuids: ['https://www.funailog.com/blog/2026/a/'],
  sitemapUrls: ['https://www.funailog.com/blog/2026/a/'],
  redirects: { '/old': { to: '/blog/2026/a/', status: 301 } },
  files: ['/rss.xml'],
  ...overrides,
});

describe('extractPage', () => {
  it('reads the facts other sites depend on', () => {
    expect(extractPage(HTML)).toEqual({
      title: '記事タイトル | フナイログ',
      description: '説明',
      canonical: 'https://www.funailog.com/blog/2026/a/',
      alternates: { ja: 'https://www.funailog.com/blog/2026/a/' },
      ogImage: 'https://www.funailog.com/api/og/article/blog/2026/a.png',
      ogUrl: 'https://www.funailog.com/blog/2026/a/',
      twitterCard: 'summary_large_image',
      headingIds: ['intro', 'detail'],
    });
  });

  it('ignores a <title> inside an inline svg', () => {
    const facts = extractPage(
      '<html><head><title>Page</title></head><body><svg><title>icon</title></svg></body></html>',
    );
    expect(facts.title).toBe('Page');
  });
});

describe('pagePath', () => {
  it('maps built files to the URLs they are served at', () => {
    expect(pagePath('index.html')).toBe('/');
    expect(pagePath('blog/2026/a/index.html')).toBe('/blog/2026/a/');
    expect(pagePath('404.html')).toBe('/404.html');
  });
});

describe('feeds and redirects', () => {
  it('reads rss guids and sitemap locations', () => {
    expect(
      extractFeedGuids(
        '<item><guid isPermaLink="true">https://x/a/</guid></item>',
      ),
    ).toEqual(['https://x/a/']);
    expect(extractSitemapUrls('<url><loc>https://x/a/</loc></url>')).toEqual([
      'https://x/a/',
    ]);
  });

  it('parses _redirects, defaulting to 302 like Cloudflare', () => {
    expect(parseRedirects('# note\n/a /b 301\n/c /d\n')).toEqual({
      '/a': { to: '/b', status: 301 },
      '/c': { to: '/d', status: 302 },
    });
  });

  it('finds a permanent redirect by exact path, without the slash, or by splat', () => {
    const redirects = parseRedirects(
      '/x /y 301\n/blog/en/* /blog/:splat 301\n/tmp /z 302',
    );
    expect(redirectFor('/x/', redirects)?.to).toBe('/y');
    expect(redirectFor('/blog/en/2026/a/', redirects)?.to).toBe('/blog/:splat');
    expect(redirectFor('/tmp', redirects)).toBeUndefined();
  });
});

describe('diffSnapshots', () => {
  it('passes an identical build', () => {
    expect(diffSnapshots(snapshot(), snapshot())).toEqual({
      errors: [],
      warnings: [],
    });
  });

  it('fails when a page disappears without a 301', () => {
    const { errors } = diffSnapshots(snapshot(), snapshot({ pages: {} }));
    expect(errors).toContain(
      '/blog/2026/a/: page removed without a 301 redirect',
    );
  });

  it('accepts a removed page that now redirects permanently', () => {
    const head = snapshot({
      pages: {},
      redirects: {
        '/old': { to: '/blog/2026/a/', status: 301 },
        '/blog/2026/a/': { to: '/blog/2026/b/', status: 301 },
      },
      sitemapUrls: [],
      feedGuids: [],
    });
    const { errors, warnings } = diffSnapshots(snapshot(), head, {
      removed: ['/blog/2026/a/'],
    });
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('fails on a changed canonical or OG image unless allowed', () => {
    const head = snapshot({
      pages: { '/blog/2026/a/': page({ ogImage: 'https://x/new.png' }) },
    });
    expect(diffSnapshots(snapshot(), head).errors).toHaveLength(1);
    expect(
      diffSnapshots(snapshot(), head, {
        changed: { '/blog/2026/a/': ['ogImage'] },
      }).errors,
    ).toEqual([]);
  });

  it('allows a change for every page under a `/path/*` or `*` pattern', () => {
    const base = snapshot({
      pages: {
        '/blog/2026/a/': page(),
        '/blog/tags/x/': page(),
      },
    });
    const head = snapshot({
      pages: {
        '/blog/2026/a/': page({ ogImage: 'https://x/new.png' }),
        '/blog/tags/x/': page({ robots: 'noindex' }),
      },
    });
    expect(
      diffSnapshots(base, head, {
        changed: { '*': ['ogImage'], '/blog/tags/*': ['robots'] },
      }).errors,
    ).toEqual([]);
    // A pattern covers only its own keys and its own paths.
    expect(
      diffSnapshots(base, head, {
        changed: { '/blog/tags/*': ['ogImage', 'robots'] },
      }).errors,
    ).toHaveLength(1);
  });

  it('only warns when a title or a heading anchor changes', () => {
    const head = snapshot({
      pages: { '/blog/2026/a/': page({ title: 'B', headingIds: [] }) },
    });
    const { errors, warnings } = diffSnapshots(snapshot(), head);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([
      '/blog/2026/a/: title changed from A to B',
      '/blog/2026/a/: heading anchors gone: #intro',
    ]);
  });

  it('fails when a feed guid, a sitemap URL, a redirect or a file goes away', () => {
    const head = snapshot({
      feedGuids: [],
      sitemapUrls: [],
      redirects: {},
      files: [],
    });
    expect(diffSnapshots(snapshot(), head).errors).toEqual([
      'rss: item https://www.funailog.com/blog/2026/a/ is gone or changed its guid (readers would see it as new)',
      'sitemap: https://www.funailog.com/blog/2026/a/ is gone',
      '_redirects: /old → /blog/2026/a/ was removed',
      '/rss.xml: file is gone',
    ]);
  });

  it('lets an allowed redirect change through', () => {
    const head = snapshot({
      redirects: { '/old': { to: '/elsewhere/', status: 301 } },
    });
    expect(
      diffSnapshots(snapshot(), head, { redirects: ['/old'] }).errors,
    ).toEqual([]);
  });
});
