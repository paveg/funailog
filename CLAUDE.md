# CLAUDE.md

Static Astro blog (www.funailog.com) served as Cloudflare Workers static assets. Bun runs the
scripts (`package.json`); `bun test` is Bun's own runner, so run `bun run test` for vitest.
Write new posts with the `writing-funailog-articles` skill. Directory rules live in the CLAUDE.md
of `src/content/blog/`, `src/lib/`, `src/pages/` and `src/styles/`.

Developer docs (CLAUDE.md files, code comments, script docs) are in English. The Japanese writing
rules for posts (`.claude/rules/blog-writing-style.md`, the writing skill) stay Japanese.

## Shop prices

Prices are fetched at build time and need `RAKUTEN_APPLICATION_ID`, `RAKUTEN_ACCESS_KEY` and
`YAHOO_CLIENT_ID` (Workers Builds variables; locally `.env` or `op run --env-file=op.env`). A shop
without them shows no price. `daily-rebuild.yml` (deploy hook `CF_DEPLOY_HOOK_URL`, 06:00 JST) keeps
them a day old at most.

## SEO contract

`seo-contract.yml` compares every PR's build with main's (`scripts/seo-contract.ts`). List intended
changes in `seo-contract.allow.json`; a `changed` key may be a path, `/path/*` or `*`. Empty the
file once the change is on main.
