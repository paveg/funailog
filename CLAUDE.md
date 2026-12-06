# CLAUDE.md

Static Astro blog (www.funailog.com) served as Cloudflare Workers static assets. Bun runs the
scripts (`package.json`); `bun test` is Bun's own runner, so run `bun run test` for vitest.
Write new posts with the `writing-funailog-articles` skill. Directory rules live in the CLAUDE.md
of `src/content/blog/`, `src/lib/`, `src/pages/` and `src/styles/`.

Developer docs (CLAUDE.md files, code comments, script docs) are in English. The Japanese writing
rules for posts (`.claude/rules/blog-writing-style.md`, the writing skill) stay Japanese.

## Rewrite on `renew`

The site is rebuilt on the long-lived branch `renew`. Feature PRs target `renew`; new and edited
posts still go to main. Merge main into `renew` regularly. Production switches with one `renew` to
main merge.

Workers Builds runs the build command set in the dashboard. Until the cutover it must work on main
(pnpm) and `renew` (Bun):

```sh
if [ -f bun.lock ]; then bun install --frozen-lockfile && bun run build; else pnpm install --frozen-lockfile && pnpm run build; fi
```

TODO(cutover): after `renew` merges into main, empty `seo-contract.allow.json`, change the dashboard
build command to `bun install --frozen-lockfile && bun run build`, and delete this section.

## Shop prices

Prices are fetched at build time and need `RAKUTEN_APPLICATION_ID`, `RAKUTEN_ACCESS_KEY` and
`YAHOO_CLIENT_ID` (Workers Builds variables; locally `.env` or `op run --env-file=op.env`). A shop
without them shows no price. `daily-rebuild.yml` (deploy hook `CF_DEPLOY_HOOK_URL`, 06:00 JST) keeps
them a day old at most; scheduled workflows run from main only, so it starts at the cutover.

## SEO contract

`seo-contract.yml` compares every PR's build with main's (`scripts/seo-contract.ts`). List intended
changes in `seo-contract.allow.json`; a `changed` key may be a path, `/path/*` or `*`. Empty the
file once the change is on main. PRs into `renew` only report the diff; the `renew` to main PR must
pass.
