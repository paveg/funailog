#!/usr/bin/env bun
// Weekly SEO report for the seo-growth skill: site totals, changes due for a
// verdict, and the posts that miss the most clicks for their position. Writes a
// query CSV per candidate to $TMPDIR/funailog-seo/<date>/ for the seo-auditor
// agent: search data stays out of the (public) repository.
//
// Env: GOOGLE_SERVICE_ACCOUNT_KEY (the JSON key, raw or base64) of a service
// account added to the Search Console property as a restricted user.
// GSC_SITE_URL overrides the property (default sc-domain:funailog.com).
// Usage: bun run seo:report [--today=YYYY-MM-DD]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  type GrowthEntry,
  type PageStats,
  type Totals,
  type Window,
  MIN_POST_AGE_DAYS,
  daysBetween,
  evaluationWindows,
  isDue,
  judge,
  rankOpportunities,
  recentWindows,
} from '../src/lib/seo-growth';

const SITE = process.env.GSC_SITE_URL ?? 'sc-domain:funailog.com';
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
      scope: 'https://www.googleapis.com/auth/webmasters.readonly',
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

const [now, before] = await Promise.all([
  siteTotals(current),
  siteTotals(previous),
]);
out.push(
  `Site, ${current.start}..${current.end}: ${now.clicks} clicks, ${now.impressions} impressions (previous 28 days: ${before.clicks}, ${before.impressions}).`,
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
const ranked = rankOpportunities(
  pageStats(await query(current, ['page'])),
  log,
  eligible,
).slice(0, CANDIDATES);

out.push(
  '',
  '## Candidates',
  '',
  '| page | clicks | impressions | CTR | expected CTR | position | missed clicks | queries |',
  '| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |',
);
const dir = join(tmpdir(), 'funailog-seo', today);
mkdirSync(dir, { recursive: true });
for (const o of ranked) {
  const rows = await query(current, ['query'], o.page);
  const csv = join(dir, `${o.page.split('/').slice(2, 4).join('-')}.csv`);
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
  out.push(
    `| ${o.page} | ${o.clicks} | ${o.impressions} | ${pct(o.clicks / Math.max(1, o.impressions))} | ${pct(o.expectedCtr)} | ${o.position.toFixed(1)} | ${o.missed.toFixed(0)} | ${csv} |`,
  );
}
if (ranked.length === 0) out.push('', 'No candidates.');

console.log(out.join('\n'));
