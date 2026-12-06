# funailog

[![CI](https://github.com/paveg/funailog/actions/workflows/ci.yml/badge.svg)](https://github.com/paveg/funailog/actions/workflows/ci.yml)
[![SEO contract](https://github.com/paveg/funailog/actions/workflows/seo-contract.yml/badge.svg)](https://github.com/paveg/funailog/actions/workflows/seo-contract.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

The source of [フナイログ (www.funailog.com)](https://www.funailog.com/), a Japanese blog about
gadgets, software engineering and everyday life.

A static Astro site served as Cloudflare Workers static assets. No server, no database: every page,
feed, OG image and shop price is produced at build time, and CI guards what search engines and
readers depend on.

## Highlights

- **Static and fast**: Astro 7 + MDX, React islands only where a page needs JavaScript, Tailwind v4
  with a paper-style light/dark theme and device fonts.
- **Scheduled posts**: a post with a future `published` date goes live on that day via a daily
  06:00 JST rebuild. Until then its URL serves a noindex placeholder.
- **Live shop prices**: affiliate cards show Rakuten and Yahoo!ショッピング prices fetched at build
  time for the exact linked item, dated 「M月D日時点」.
- **SEO contract**: every PR is built next to `main`, and CI fails when URLs, canonicals, OG tags,
  RSS, the sitemap or redirects change without being listed in `seo-contract.allow.json`.
- **Measured SEO loop**: a weekly routine reads Google Search Console, changes one post at a time,
  and judges each change 28 days after it goes live. Metadata-only changes merge on their own.
- **Content guardrails**: heading length, Japanese spacing and style, AI-involvement disclosure,
  affiliate disclosure, image EXIF and pinned GitHub Actions are all lint errors, not review notes.
- **Generated OG images**: one card per post (topic emoji + title) rendered with satori at build
  time.

## Quick start

Requirements: [Bun](https://bun.sh) 1.4 and Node.js 26 (see `mise.toml` and `.node-version`).

```sh
bun install
bun run dev      # http://localhost:4321
bun run build    # static output in dist/
bun run preview  # serve dist/
```

The site builds without any secrets. A shop without its API keys simply shows no price.

## Commands

| Command                    | What it does                                                         |
| -------------------------- | -------------------------------------------------------------------- |
| `bun run lint`             | Every `lint:*` check in parallel (content, types, format, knip …)    |
| `bun run test`             | Unit tests (vitest). `bun test` is Bun's own runner, not this suite  |
| `bun run test:a11y`        | axe-core checks on the built site (Playwright)                       |
| `bun run fix`              | Auto-fix Japanese spacing, format, ESLint, markdownlint and textlint |
| `bun run lint:content`     | Frontmatter, heading length, Japanese style and draft rules          |
| `bun run link-cards:warm`  | Fetch metadata for new link cards into `src/data/link-cards.json`    |
| `bun run find:jan`         | Suggest JAN codes for Yahoo!ショッピング affiliate cards             |
| `bun run check:prices:op`  | Check the Rakuten and Yahoo APIs with 1Password secrets              |
| `bun run seo:report:op`    | Search Console report that drives the weekly SEO routine             |
| `bun run emoji:add <name>` | Vendor a Twemoji SVG for a new topic                                 |

## Writing a post

Posts live at `src/content/blog/{year}/{slug}.mdx` and are served at `/blog/{year}/{slug}/`.

```yaml
---
title: DELL U4025QW レビュー｜5K2K 40インチを2年以上使用 # <title>, ≤ 32 width units
heading: U4025QW レビュー # on-page H1, one line on phones
description: ...
published: 2026-12-11 # a future date + isPublished: true = scheduled
isPublished: true
category: gadgets
topic: desk
ai: assisted # none | assisted | drafted
---
```

`bun run lint:content` explains every rule it enforces; `src/content/blog/CLAUDE.md` lists the rest.
Images go in `src/assets/blog/{year}/` and must have no camera, date or GPS EXIF
(`bun run fix:images` strips it).

## Secrets

All secrets are optional and read from environment variables only.

| Variable                                                     | Used by                                         |
| ------------------------------------------------------------ | ----------------------------------------------- |
| `RAKUTEN_APPLICATION_ID`, `RAKUTEN_ACCESS_KEY`               | Build: Rakuten prices                           |
| `YAHOO_CLIENT_ID`                                            | Build: Yahoo!ショッピング prices                |
| `AMAZON_CREATORS_CLIENT_ID`, `AMAZON_CREATORS_CLIENT_SECRET` | `check:amazon` (Creators API, not wired)        |
| `GOOGLE_SERVICE_ACCOUNT_KEY`                                 | `seo:report` (Search Console, read-only)        |
| `CF_DEPLOY_HOOK_URL` (GitHub secret)                         | `daily-rebuild.yml` triggers a production build |

Locally, either copy `.env.example` to `.env`, or keep them in 1Password and run any command with
`op run --env-file=op.env -- <command>`. `op.env` holds `op://` references only, so it is committed;
change the vault and item names there if yours differ. In production the build variables are set
in Workers Builds.

## Deployment

Cloudflare Workers Builds deploys `main` to production and every PR to a Worker preview
(`wrangler.json`, assets only). `daily-rebuild.yml` calls the deploy hook at 06:00 JST, which
publishes scheduled posts and refreshes prices.

## CI

| Workflow            | Runs on          | Checks                                                              |
| ------------------- | ---------------- | ------------------------------------------------------------------- |
| `ci.yml`            | PRs and `main`   | `lint`, unit tests, build, axe-core                                 |
| `seo-contract.yml`  | PRs to `main`    | Build diff against `main`; auto-merges metadata-only SEO growth PRs |
| `docs.yml`          | Markdown changes | markdownlint                                                        |
| `daily-rebuild.yml` | 06:00 JST        | Production rebuild                                                  |

GitHub Actions are pinned by commit SHA (`uses: owner/action@<sha> # vX.Y.Z`); `lint:actions`
fails otherwise.

## AI agents

The repository ships its own agent files in `.claude/`:

- `writing-funailog-articles` skill: turns notes into a new post that passes every check.
- `seo-growth` skill: the weekly Search Console routine. One change per post, logged in
  `src/data/growth-log.json`, judged after 28 days.
- `seo-auditor` agent: an evidence-only SEO review of one post, used by both skills.

Agents open PRs and never merge them. The one exception is an SEO growth PR that
`scripts/seo-auto-merge.ts` finds metadata-only (one post's title, description or internal
links, at most one a week): `seo-contract.yml` merges it once the contract holds.

## Project layout

```text
src/
  content/blog/   posts ({year}/{slug}.mdx)
  content/site/   site metadata (meta.yml: author, links, affiliate IDs)
  config/site.ts  categories, languages, pagination
  components/     Astro parts and React islands
  lib/            pure logic and its tests (posts, prices, SEO, lint rules)
  pages/          routes, including build-time /api/og and /api/thumb images
  styles/         theme and prose styles
scripts/          lint, report and maintenance scripts (run with bun)
.claude/          agent skills, rules and the SEO auditor
```

## Using it for your own blog

The setup is meant to become a template. Today the site-specific values live in
`src/content/site/meta.yml` and `src/config/site.ts`, secrets come only from environment
variables, and 1Password is optional. Posts, pages and the agents' Japanese writing rules are
funailog's own.

## License

[MIT](LICENSE). Twemoji graphics in `src/assets/emoji/` are CC-BY 4.0.
