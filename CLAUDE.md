# CLAUDE.md

Static Astro blog (www.funailog.com) served as Cloudflare Workers static assets. Bun runs the
scripts (`package.json`); `bun test` is Bun's own runner, so run `bun run test` for vitest.
Directory rules live in the CLAUDE.md of `src/content/blog/`, `src/lib/`, `src/pages/` and
`src/styles/`.

Developer docs (CLAUDE.md files, code comments, script docs, the seo-growth skill) are in English.
The Japanese writing rules for posts (`.claude/rules/blog-writing-style.md`, the writing skill,
the seo-auditor agent) stay Japanese.

## Agent files

- `writing-funailog-articles` skill: every new post.
- `seo-growth` skill: the weekly SEO routine (`bun run seo:report`, `src/data/growth-log.json`).
- `seo-auditor` agent: evidence-only SEO review of one post, called by both skills.

A rule that a script can check goes in `bun run lint` or a test, not in these files. Agents open
PRs and never merge them. Ryota merges article PRs, except SEO growth PRs that
`scripts/seo-auto-merge.ts` finds metadata-only: `seo-contract.yml` merges those once the
contract holds (Ryota 2026-12-06).

## Shop prices

Prices are fetched at build time and need `RAKUTEN_APPLICATION_ID`, `RAKUTEN_ACCESS_KEY` and
`YAHOO_CLIENT_ID` (Workers Builds variables; locally `.env` or `op run --env-file=op.env`). A shop
without them shows no price. `daily-rebuild.yml` (deploy hook `CF_DEPLOY_HOOK_URL`, 06:00 JST) keeps
them a day old at most.

## SEO contract

`seo-contract.yml` compares every PR's build with main's (`scripts/seo-contract.ts`). List intended
changes in `seo-contract.allow.json`; a `changed` key may be a path, `/path/*` or `*`. Empty the
file once the change is on main.
