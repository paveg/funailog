# src/lib/

remark/rehype plugins and build-time helpers. Tests sit next to the code as `*.test.ts`
(vitest, `bun run test`); pure logic gets a fast-check law with a calibration.

## Link cards

A bare URL on its own line becomes a card in three steps: `remark-link.ts` marks it with
`hProperties.dataLinkcard`, the article page maps `a` to `src/components/Link.astro`, and
`Link.astro` renders `LinkCard.astro` when `data-linkcard` is set. Restyle ordinary links in
`Link.astro`. Metadata is cached in `src/data/link-cards.json` (`link-card-cache.ts`), images in
`public/.cache/embed/{sha256}.avif` (`api.ts`, not in git).

## Build-time fetches

Every fetch of an outside URL goes through `assertPublicUrl` (`ssrf-guard.ts`). A blocked URL
warns and falls back; the build does not fail.

## Drafts

`isVisible` (`posts.ts`) shows drafts in dev; pages, related posts, posts.json and OG use it.
`rss.xml.ts` and `llms.txt.ts` use `isLive` so feeds never carry drafts or scheduled posts, even
in dev. Keep the two apart (PR #151).

## BudouX

`rehype-budoux.ts` adds `<wbr>` to headings only and skips links; body text wraps by CSS. Read
`docs/adr/0001-prose-typography-layered-design.md` before changing its scope.
