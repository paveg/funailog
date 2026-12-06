# CLAUDE.md

Guidance for Claude Code when working in this repository.

## Commands

```bash
bun run dev       # dev server (localhost only; never enable server.host, see astro.config.ts)
bun run build     # prebuild cleans dist, then astro build, then removes dist/styleguide
bun run lint      # runs every lint:* script in parallel (astro check, actions pins, content, eslint, prettier, knip, markdownlint, textlint, tsc)
bun run fix       # prettier, eslint, markdownlint and textlint autofixes
bun run test      # vitest (unit tests in src/lib/*.test.ts)
bun run test:a11y # Playwright + axe-core (e2e/a11y.test.ts only)
```

Bun is the package manager and runs the TypeScript scripts in `scripts/` directly.
`astro build` itself still runs on Node (`.node-version`): `bun run` keeps the `node` shebang.
`bun run test` runs vitest; `bun test` would run Bun's own test runner instead, so do not use it.

Lint fails on more than eslint and tsc: knip (unused files and dependencies) and textlint
(AI-style prose in MDX) fail it too.

## Architecture

Static Astro blog (www.funailog.com). Every page is generated into `dist/` at build time and served
as Cloudflare Workers static assets (`wrangler.json`). It is not Cloudflare Pages and not SSR.
`astro.config.ts` has no adapter or output setting on purpose; keep it that way.
`src/pages/api/*` are static files generated at build time, not runtime endpoints.

Styling is Tailwind v4, CSS-first. The theme (colours, fonts, tokens) lives in `src/styles/theme.css`.
The root `tailwind.config.mjs` is a leftover nothing loads; editing it changes nothing.

Blog posts live in `src/content/blog/{year}/*.mdx`. Content is Japanese only for now.
The portfolio moved to https://me.funailog.com/; `src/content/portfolio/*.yml` remains only for the
CV PDF (`bun run cv`). Fixed pages are `src/content/page/*.mdx` (about, privacy); site metadata is
`src/content/site/meta.yml`. Write new posts with the `writing-funailog-articles` skill (`.claude/skills/`).

Directory-specific rules are in the CLAUDE.md of `src/content/blog/`, `src/lib/`, `src/pages/` and `src/styles/`.

## Rewrite on `renew`

The site is being rebuilt on the long-lived branch `renew`. Feature PRs target `renew`; new and
edited posts still go to main. Merge main into `renew` regularly. Production switches with one
`renew` to main merge.

Cloudflare Workers Builds builds every branch with the build command set in the dashboard
(not in this repo). Until the cutover it must work on main (pnpm) and `renew` (Bun):

```sh
if [ -f bun.lock ]; then bun install --frozen-lockfile && bun run build; else pnpm install --frozen-lockfile && pnpm run build; fi
```

TODO(cutover): after `renew` merges into main, empty `seo-contract.allow.json`, change the dashboard build command to
`bun install --frozen-lockfile && bun run build` and delete this note.

Developer docs (CLAUDE.md files, ADRs, code comments, script docs) are written in English.
The Japanese writing rules for posts (`.claude/rules/blog-writing-style.md`, the writing skill) stay Japanese.

## Shop prices

AffiliateCard shows Rakuten and Yahoo!ショッピング prices fetched at build time (src/lib/shop-prices.ts)
with the date they were fetched: the price of the exact item the card links to (Rakuten `pc` URL,
ValueCommerce `vc_url`), never the cheapest search hit. Yahoo can instead take `yahoo={{ jan }}`: the
cheapest new, in-stock offer for that exact JAN, linked through ValueCommerce (IDs in meta.yml); without
an offer the button links a Yahoo search for the JAN. `bun run find:jan` suggests JANs for the cards. Typed `price` props are never shown. The build
reads `RAKUTEN_APPLICATION_ID`, `RAKUTEN_ACCESS_KEY` and `YAHOO_CLIENT_ID` (Workers Builds variables;
locally .env or `op run --env-file=op.env`); a shop without them shows no price, and a failed lookup
only warns. `daily-rebuild.yml` calls the Workers Builds
deploy hook (secret `CF_DEPLOY_HOOK_URL`) at 06:00 JST so prices are at most a day old. Scheduled
workflows run from main only, so it starts at the cutover.

## GitHub Actions

Pin every `uses:` to a commit SHA followed by `# vX.Y.Z`. A tag fails `bun run lint` (`lint:actions`).
Use the latest release's SHA for new actions. Renovate updates the SHAs.

## SEO contract

On every PR, `.github/workflows/seo-contract.yml` builds main and the PR (PRs into `renew` also compare
against main) and `scripts/seo-contract.ts` compares URLs, canonical, og:image, og:url, robots,
RSS guids, sitemap URLs, `_redirects` and the list of files in dist.
A removed page passes only if a 301 (exact path or splat) covers it. Title, description and heading
anchor changes are warnings. List intended changes (removed pages, canonical or OG changes, redirect
changes) in `seo-contract.allow.json`; a `changed` key may be a path, `/path/*` or `*`.
Empty the file once the change is on main (main becomes the new baseline).
The rules live in `src/lib/seo-contract.ts`.
PRs into `renew` only report the diff; the final `renew` to main PR must pass.

The path alias `@/` points to `src/`. ESLint enforces import order (`bun run fix` sorts it).
