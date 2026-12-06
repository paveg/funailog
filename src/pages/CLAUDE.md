# src/pages/

Every route is generated at build time, `api/` (posts.json, OG and thumbnail images) included.
Behaviour that needs a runtime belongs in a React island.

- Posts: `blog/[...slug].astro`, URL `/blog/{year}/{slug}/` (`post.id` holds the year).
- `[slug].astro` serves the `page` collection (about, privacy), not posts.
- Series: `blog/series/[series].astro`, keyed by the frontmatter `series`, ordered by `seriesOrder`.

## i18n

There are no English pages yet. One is a hand-written `.astro` under `src/pages/en/` using
`useTranslations('en')`; `generateHreflangs()` only returns ja and x-default, so such a page
writes its hreflang links itself. UI strings go in both maps of `src/i18n/ui.ts` and are read
with `t()`. Old portfolio URLs redirect to https://me.funailog.com/ in `public/_redirects`.
