---
name: seo-growth
description: Use for the weekly funailog SEO routine, or when asked to improve an existing post's search traffic (「SEO を回して」「検索流入を伸ばして」). One measured change per post, judged 28 days after it goes live. Not for writing a new post.
---

# SEO growth routine

Each run changes at most one post and judges earlier changes. The numbers come from
`bun run seo:report`; the rules behind them (windows, the site's own CTR curve, the
verdict) live in `src/lib/seo-growth.ts`. Open PRs from `claude/seo-*` branches only. Never merge
and never enable auto-merge yourself: `seo-contract.yml` merges a PR on its own once
the SEO contract holds and `scripts/seo-auto-merge.ts` finds it metadata-only
(`title`/`description` of one post, internal links, the growth log, removed heading
allowances; at most one new change a week). Anything else waits for Ryota.

## 1. Report

```bash
git fetch --unshallow 2>/dev/null; bun run seo:report   # locally: bun run seo:report:op
```

Exit 2 means `GOOGLE_SERVICE_ACCOUNT_KEY` is missing: report that and stop.

## 2. Verdicts

For every entry under "Due for a verdict", copy its `result` line into the entry in
`src/data/growth-log.json`. For `worse`, revert the change in the post too. Put all
verdicts in one PR titled `SEO: verdicts YYYY-MM-DD`, with the report's lines for
them in the body.

## 3. One change

One change a week, from one of three tracks that take turns: click → index →
reach. The report names this week's order (`trackOrder` in
`seo-growth.ts`); take the first track that has something to do.

### Click track

Take the first candidate. Run the `seo-auditor` agent with the post's path, its CSV
from the report and the report's window. Skip to the next candidate when the
auditor's verdict is 「そのまま」 or 「検索以外で読ませる」, or its proposals repeat
a change whose verdict was `worse` in the growth log.

Make the single proposal with the most evidence: a `title`/`description`, one
heading, or internal links to the post. Not two at once, or the verdict can't tell
which worked. Body rewrites stay out (the auditor already limits older posts).
`bun run lint:content` must pass.

Add an entry to `src/data/growth-log.json` in the same commit:

```json
{
  "id": "YYYY-MM-<slug>-<what>",
  "page": "/blog/<year>/<slug>/",
  "change": "title: <before> → <after>",
  "hypothesis": "<query> の CTR が順位 <n> の平均より低い。<why the change helps>"
}
```

No `date`: the report dates a change by the merge commit that added its entry.
Run `bun scripts/seo-auto-merge.ts` before pushing and say in the PR body whether it
will merge on its own. Open the PR `SEO: <slug> <what>` with the auditor's table in the body. Quote only
the queries the change targets; the repository is public.

### Index track

The report's "Not indexed" table runs every live post through URL Inspection.
Take the first row whose action is `link` and that has no open change. Add one
sentence with a link to the post in the body of the first post under "link from"
that fits the text; never add a section or rewrite a sentence around it. Log it
with `"metric": "index"` and a `change` of `internal link: <source page> → <page>`;
its verdict is whether Google indexes the page 28 days after it goes live.

The other actions are for Ryota: put each in the reply, never in a PR.
`consolidate` names the post it overlaps (merge with a 301?), `refresh` means the
post is linked and crawled but still not indexed (update the body?), `fix` is a
technical fault (noindex, redirect, error) to fix first. A manual "Request
indexing" in Search Console helps every row: on 2026-12-06 it got 10 of 12 posts
indexed within minutes.

### Reach track

The report's "Low reach" table lists indexed posts, 60 days or older, with fewer
than 50 impressions in 90 days (`src/lib/seo-reach.ts`), most impressions first.
Take the first row; its action says what to try:

- `link`: no other post's body links to it yet. Add one sentence with a link, as in
  the index track, from the first post under "link from" that fits the text. Log a
  `change` of `internal link: <source page> → <page>`.
- `retarget`: it is linked, or a link was already tried. Run the `seo-auditor` agent
  with the post's path and the CSV from the table (90-day window). Change the
  `title` or the `description`, not both, toward a query the CSV or the auditor's
  evidence shows people search. No evidence of demand (an empty CSV and nothing the
  auditor can cite): skip to the next row; never invent a query.

Log it with `"metric": "reach"`. Its verdict compares the page's impressions in the
28 days after the change with the 28 days before, scaled by the site's own swing:
20 or more over the expected count is `better`, 20 or more under is `worse`
(revert it). Copy the report's `result` line, which carries a `gain`, not a ratio.

## 4. Reply

Site totals, verdicts, the PR links, the next candidate, the not-indexed
posts with their action and full URL (for a manual request), and how many
posts are under "Low reach". Nothing else.

## Setup (once, by Ryota)

1. In Google Cloud, enable the Search Console API and create a service account
   with a JSON key.
2. Search Console → Settings → Users and permissions: add the account's email
   with Restricted permission, and in GA4 (property フナイログ, Property access
   management) add it as Viewer for the users line (`GA4_PROPERTY_ID` overrides
   the property).
3. Store the JSON in 1Password (`funailog` vault, item `Google Search Console`,
   field `service_account_json`; `op.env` points there), and as
   `GOOGLE_SERVICE_ACCOUNT_KEY` in the cloud environment the routine runs in
   (base64 is fine for a one-line value). Set `GSC_SITE_URL` if the property is a
   URL prefix rather than `sc-domain:funailog.com`.
