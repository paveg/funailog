#!/usr/bin/env bun
// Weekly SEO report for the seo-growth skill: site totals, changes due for a
// verdict, GA4 users by channel, the posts that miss the most clicks for their position, the posts
// Google has not indexed (URL Inspection, the unread track), and the indexed
// posts Google rarely shows (the reach track). Writes a
// query CSV per candidate to $TMPDIR/funailog-seo/<date>/ for the seo-auditor
// agent: search data stays out of the (public) repository.
//
// Env: GOOGLE_SERVICE_ACCOUNT_KEY (the JSON key, raw or base64) of a service
// account added to the Search Console property as a restricted user.
// The same account reads GA4 users as a property Viewer.
// GSC_SITE_URL overrides the property (default sc-domain:funailog.com),
// GA4_PROPERTY_ID the GA4 property (default 347557826, フナイログ).
// Usage: bun run seo:report [--today=YYYY-MM-DD]
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { parse as parseYAML } from 'yaml';

import {
  type GrowthEntry,
  type PageStats,
  type Totals,
  type Window,
  MIN_POST_AGE_DAYS,
  addDays,
  daysBetween,
  evaluationWindows,
  isDue,
  isIndexDue,
  judge,
  judgeIndex,
  rankOpportunities,
  recentWindows,
  trackOrder,
} from '../src/lib/seo-growth';
import {
  type PostFacts,
  bodyLinks,
  coverageOf,
  indexAction,
  linkSources,
  nearest,
} from '../src/lib/seo-index';
import {
  REACH_WINDOW_DAYS,
  judgeReach,
  linkTried,
  rankLowReach,
  reachAction,
} from '../src/lib/seo-reach';

const SITE = process.env.GSC_SITE_URL ?? 'sc-domain:funailog.com';
const GA4_PROPERTY = process.env.GA4_PROPERTY_ID ?? '347557826';
const LOG = 'src/data/growth-log.json';
const CANDIDATES = 3;
const today =
  process.argv.find((a) => a.startsWith('--today='))?.slice(8) ??
  new Date().toISOString().slice(0, 10);

const serviceAccount = (): { client_email: string; private_key: string } => {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) {
    console.error(
      'GOOGLE_SERVICE_ACCOUNT_KEY is not set (see .claude/skills/seo-growth/SKILL.md, Setup).',
    );
    process.exit(2);
  }
  return JSON.parse(
    raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf-8'),
  );
};

const base64url = (data: string | ArrayBuffer) =>
  Buffer.from(typeof data === 'string' ? data : new Uint8Array(data)).toString(
    'base64url',
  );

const accessToken = async (): Promise<string> => {
  const { client_email, private_key } = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64url(
    JSON.stringify({
      iss: client_email,
      scope:
        'https://www.googleapis.com/auth/webmasters.readonly https://www.googleapis.com/auth/analytics.readonly',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  )}`;
  const der = Buffer.from(
    private_key.replace(/-----[^-]+-----|\s/g, ''),
    'base64',
  );
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${base64url(signature)}`,
    }),
  });
  if (!response.ok)
    throw new Error(`token: HTTP ${response.status} ${await response.text()}`);
  return ((await response.json()) as { access_token: string }).access_token;
};

type Row = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

const token = await accessToken();
const query = async (
  window: Window,
  dimensions: string[],
  page?: string,
): Promise<Row[]> => {
  const response = await fetch(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE)}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        startDate: window.start,
        endDate: window.end,
        dimensions,
        rowLimit: 25000,
        ...(page && {
          dimensionFilterGroups: [
            {
              filters: [
                {
                  dimension: 'page',
                  operator: 'equals',
                  expression: `https://www.funailog.com${page}`,
                },
              ],
            },
          ],
        }),
      }),
    },
  );
  if (!response.ok)
    throw new Error(`GSC: HTTP ${response.status} ${await response.text()}`);
  return ((await response.json()) as { rows?: Row[] }).rows ?? [];
};

type Inspection = { coverageState?: string; lastCrawlTime?: string };
const inspect = async (page: string): Promise<Inspection> => {
  const response = await fetch(
    'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        inspectionUrl: `https://www.funailog.com${page}`,
        siteUrl: SITE,
      }),
    },
  );
  if (!response.ok)
    throw new Error(
      `URL Inspection: HTTP ${response.status} ${await response.text()}`,
    );
  return (
    (
      (await response.json()) as {
        inspectionResult?: { indexStatusResult?: Inspection };
      }
    ).inspectionResult?.indexStatusResult ?? {}
  );
};

type Ga4Row = {
  dimensionValues?: { value: string }[];
  metricValues: { value: string }[];
};
/** GA4 active users and sessions per window, optionally split by a dimension. */
const ga4 = async (windows: Window[], dimensions: string[] = []) => {
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY}:runReport`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        dateRanges: windows.map((w) => ({
          startDate: w.start,
          endDate: w.end,
        })),
        dimensions: dimensions.map((name) => ({ name })),
        metrics: [{ name: 'activeUsers' }, { name: 'sessions' }],
        orderBys: [{ metric: { metricName: 'activeUsers' }, desc: true }],
      }),
    },
  );
  if (!response.ok)
    throw new Error(`GA4: HTTP ${response.status} ${await response.text()}`);
  return (((await response.json()) as { rows?: Ga4Row[] }).rows ?? []).map(
    (r) => ({
      keys: r.dimensionValues?.map((d) => d.value) ?? [],
      users: Number(r.metricValues[0]!.value),
      sessions: Number(r.metricValues[1]!.value),
    }),
  );
};

const totals = (rows: Row[]): Totals => ({
  clicks: rows.reduce((n, r) => n + r.clicks, 0),
  impressions: rows.reduce((n, r) => n + r.impressions, 0),
});
const siteTotals = async (window: Window) => totals(await query(window, []));

const pageStats = (rows: Row[]): PageStats[] => {
  const byPath = new Map<string, PageStats>();
  for (const r of rows) {
    const page = new URL(r.keys![0]!).pathname;
    const p = byPath.get(page) ?? {
      page,
      clicks: 0,
      impressions: 0,
      position: 0,
    };
    // Weight position by impressions when http/https or host variants merge.
    const impressions = p.impressions + r.impressions;
    p.position =
      impressions === 0
        ? r.position
        : (p.position * p.impressions + r.position * r.impressions) /
          impressions;
    p.clicks += r.clicks;
    p.impressions = impressions;
    byPath.set(page, p);
  }
  return [...byPath.values()];
};

const postFile = (page: string) => {
  const match = /^\/blog\/(\d{4}\/[^/]+)\/$/.exec(page);
  return match ? `src/content/blog/${match[1]}.mdx` : undefined;
};
const published = (file: string) =>
  /^published:\s*['"]?(\d{4}-\d{2}-\d{2})/m.exec(
    readFileSync(file, 'utf-8'),
  )?.[1];

/** The day the commit that added the entry landed on main (squash merges). */
const liveSince = (entry: GrowthEntry) =>
  execFileSync('git', [
    'log',
    '--reverse',
    '--format=%cs',
    `-S"id": "${entry.id}"`,
    '--',
    LOG,
  ])
    .toString()
    .split('\n')[0];

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const log: GrowthEntry[] = JSON.parse(readFileSync(LOG, 'utf-8'));
const { current, previous } = recentWindows(today);
const out: string[] = [`# SEO report ${today}`, ''];

const usersSection = async () => {
  // With two date ranges GA4 adds a date_range_N dimension after the others.
  const byRange = await ga4([current, previous]);
  const range = (n: number) =>
    byRange.find((r) => r.keys.at(-1) === `date_range_${n}`) ?? {
      users: 0,
      sessions: 0,
    };
  const channels = await ga4([current], ['sessionDefaultChannelGroup']);
  return [
    `GA4, same window: ${range(0).users} active users, ${range(0).sessions} sessions (previous 28 days: ${range(1).users}, ${range(1).sessions}).`,
    `By channel: ${channels.map((c) => `${c.keys[0]} ${c.users}`).join(', ') || 'no data'} (users).`,
  ];
};

const [now, before] = await Promise.all([
  siteTotals(current),
  siteTotals(previous),
]);
out.push(
  `Site, ${current.start}..${current.end}: ${now.clicks} clicks, ${now.impressions} impressions (previous 28 days: ${before.clicks}, ${before.impressions}).`,
  ...(await usersSection()),
  `This week's tracks, in order: ${trackOrder(log).join(' → ')} (take the first with something to do).`,
  '',
  '## Due for a verdict',
  '',
);

let due = 0;
for (const entry of log.filter((e) => !e.result)) {
  const since = liveSince(entry);
  if (!since) {
    out.push(`- ${entry.id}: not on main yet`);
    continue;
  }
  if (entry.metric === 'index') {
    if (!isIndexDue(since, today)) {
      out.push(`- ${entry.id}: live since ${since}, waiting`);
      continue;
    }
    due++;
    const state = await inspect(entry.page);
    const verdict = judgeIndex(coverageOf(state.coverageState) === 'indexed');
    out.push(
      `- ${entry.id} (${entry.page}): **${verdict}**, now "${state.coverageState}".`,
      `  result: {"evaluated": "${today}", "verdict": "${verdict}"}`,
    );
    continue;
  }
  if (!isDue(since, today)) {
    out.push(`- ${entry.id}: live since ${since}, waiting`);
    continue;
  }
  due++;
  const w = evaluationWindows(since);
  const [pb, pa, sb, sa] = await Promise.all([
    query(w.before, [], entry.page).then(totals),
    query(w.after, [], entry.page).then(totals),
    siteTotals(w.before),
    siteTotals(w.after),
  ]);
  if (entry.metric === 'reach') {
    const { verdict, gain } = judgeReach(
      { before: pb, after: pa },
      { before: sb, after: sa },
    );
    out.push(
      `- ${entry.id} (${entry.page}): **${verdict}**, gain ${gain}. Page impressions ${pb.impressions} → ${pa.impressions}; site impressions ${sb.impressions} → ${sa.impressions}.`,
      `  result: {"evaluated": "${today}", "verdict": "${verdict}", "gain": ${gain}}`,
    );
    continue;
  }
  const { verdict, ratio } = judge(
    { before: pb, after: pa },
    { before: sb, after: sa },
  );
  out.push(
    `- ${entry.id} (${entry.page}): **${verdict}**, ratio ${ratio}. Page clicks ${pb.clicks} → ${pa.clicks}, impressions ${pb.impressions} → ${pa.impressions}; site clicks ${sb.clicks} → ${sa.clicks}.`,
    `  result: {"evaluated": "${today}", "verdict": "${verdict}", "ratio": ${ratio}}`,
  );
}
if (log.every((e) => e.result)) out.push('- none open');
else if (due === 0) out.push('', 'Nothing is due yet.');

const eligible = (page: string) => {
  const file = postFile(page);
  const date = file && existsSync(file) ? published(file) : undefined;
  return !!date && daysBetween(date, today) >= MIN_POST_AGE_DAYS;
};
const currentPages = pageStats(await query(current, ['page']));
const ranked = rankOpportunities(currentPages, log, eligible).slice(
  0,
  CANDIDATES,
);

out.push(
  '',
  '## Candidates',
  '',
  '| page | clicks | impressions | CTR | expected CTR | position | missed clicks | queries |',
  '| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |',
);
const dir = join(tmpdir(), 'funailog-seo', today);
mkdirSync(dir, { recursive: true });
/** The page's queries as CSV for the seo-auditor agent; returns the path. */
const writeQueries = async (window: Window, page: string) => {
  const rows = await query(window, ['query'], page);
  const csv = join(dir, `${page.split('/').slice(2, 4).join('-')}.csv`);
  writeFileSync(
    csv,
    [
      'query,clicks,impressions,ctr,position',
      ...rows.map(
        (r) =>
          `"${r.keys![0]!.replaceAll('"', '""')}",${r.clicks},${r.impressions},${r.ctr.toFixed(4)},${r.position.toFixed(1)}`,
      ),
    ].join('\n') + '\n',
  );
  return csv;
};
for (const o of ranked) {
  const csv = await writeQueries(current, o.page);
  out.push(
    `| ${o.page} | ${o.clicks} | ${o.impressions} | ${pct(o.clicks / Math.max(1, o.impressions))} | ${pct(o.expectedCtr)} | ${o.position.toFixed(1)} | ${o.missed.toFixed(0)} | ${csv} |`,
  );
}
if (ranked.length === 0) out.push('', 'No candidates.');

// The unread track: every live post through URL Inspection.
type LivePost = PostFacts & {
  file: string;
  published: string;
  links: string[];
};
const livePosts: LivePost[] = readdirSync('src/content/blog')
  .filter((year) => /^\d{4}$/.test(year))
  .flatMap((year) =>
    readdirSync(`src/content/blog/${year}`)
      .filter((f) => f.endsWith('.mdx'))
      .map((f) => `src/content/blog/${year}/${f}`),
  )
  .flatMap((file) => {
    const source = readFileSync(file, 'utf-8');
    const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)!;
    const data = parseYAML(m[1]!) as {
      published: string | Date;
      isPublished?: boolean;
      topic: string;
      tags?: string[];
    };
    const date = new Date(data.published).toISOString().slice(0, 10);
    if (data.isPublished === false || date > today) return [];
    return [
      {
        file,
        page: `/blog/${file.slice('src/content/blog/'.length, -4)}/`,
        published: date,
        topic: data.topic,
        tags: data.tags ?? [],
        links: bodyLinks(source.slice(m[0].length)),
      },
    ];
  });

const states = new Map<string, Inspection>();
for (let i = 0; i < livePosts.length; i += 5) {
  await Promise.all(
    livePosts
      .slice(i, i + 5)
      .map(async (p) => states.set(p.page, await inspect(p.page))),
  );
}
const clicksOf = new Map(currentPages.map((p) => [p.page, p.clicks]));
const indexedPosts = livePosts
  .filter((p) => coverageOf(states.get(p.page)?.coverageState) === 'indexed')
  .map((p) => ({ ...p, clicks: clicksOf.get(p.page) ?? 0 }));
const inboundOf = (page: string) =>
  livePosts.filter((o) => o.page !== page && o.links.includes(page)).length;
const openPages = new Set(log.filter((e) => !e.result).map((e) => e.page));
const notIndexed = livePosts
  .filter((p) => coverageOf(states.get(p.page)?.coverageState) !== 'indexed')
  .map((p) => {
    const inbound = inboundOf(p.page);
    const near = nearest(p, livePosts);
    const action = indexAction({
      coverage: coverageOf(states.get(p.page)?.coverageState),
      ageDays: daysBetween(p.published, today),
      bodyInbound: inbound,
      nearestScore: near?.score ?? 0,
    });
    return { p, inbound, near, action };
  });

out.push(
  '',
  `## Not indexed (${notIndexed.length} of ${livePosts.length} live posts)`,
  '',
  '| page | state | last crawl | body links in | nearest (overlap) | action | link from |',
  '| :--- | :--- | :--- | ---: | :--- | :--- | :--- |',
);
for (const { p, inbound, near, action } of notIndexed) {
  const state = states.get(p.page)!;
  const sources =
    action === 'link'
      ? linkSources(p, indexedPosts)
          .filter((s) => !s.links.includes(p.page))
          .map((s) => `${s.page} (${s.clicks} clicks)`)
          .join(', ')
      : '';
  out.push(
    `| ${p.page}${openPages.has(p.page) ? ' (open change)' : ''} | ${state.coverageState ?? '?'} | ${state.lastCrawlTime?.slice(0, 10) ?? '-'} | ${inbound} | ${near ? `${near.page} (${near.score})` : '-'} | ${action} | ${sources} |`,
  );
}
if (notIndexed.length === 0) out.push('', 'Every live post is indexed.');
const manual = notIndexed.filter((n) => n.action !== 'wait');
if (manual.length > 0) {
  out.push(
    '',
    'For Ryota: Search Console → URL inspection → Request indexing (no API for it):',
    '',
    ...manual.map((n) => `- https://www.funailog.com${n.p.page}`),
  );
}

// The reach track: indexed posts old enough to judge that Google rarely shows.
const reachWindow = {
  start: addDays(current.end, -(REACH_WINDOW_DAYS - 1)),
  end: current.end,
};
const reachStats = new Map(
  pageStats(await query(reachWindow, ['page'])).map((p) => [p.page, p]),
);
const lowReach = rankLowReach(
  indexedPosts
    .filter((p) => daysBetween(p.published, today) >= MIN_POST_AGE_DAYS)
    .map((p) => ({
      ...p,
      impressions: reachStats.get(p.page)?.impressions ?? 0,
      position: reachStats.get(p.page)?.position,
    })),
  log,
);
out.push(
  '',
  `## Low reach (${lowReach.length} indexed posts, ${reachWindow.start}..${reachWindow.end})`,
  '',
  '| page | impressions | position | body links in | action | link from / queries |',
  '| :--- | ---: | ---: | ---: | :--- | :--- |',
);
let retargets = 0;
for (const p of lowReach) {
  const inbound = inboundOf(p.page);
  const action = reachAction({
    bodyInbound: inbound,
    linkTried: linkTried(p.page, log),
  });
  const detail =
    action === 'link'
      ? linkSources(p, indexedPosts)
          .filter((s) => !s.links.includes(p.page))
          .map((s) => `${s.page} (${s.clicks} clicks)`)
          .join(', ')
      : retargets++ < CANDIDATES
        ? await writeQueries(reachWindow, p.page)
        : '';
  out.push(
    `| ${p.page} | ${p.impressions} | ${p.position?.toFixed(1) ?? '-'} | ${inbound} | ${action} | ${detail} |`,
  );
}
if (lowReach.length === 0) out.push('', 'No low-reach posts.');

console.log(out.join('\n'));
