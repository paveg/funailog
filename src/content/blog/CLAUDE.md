# src/content/blog/

Posts live at `{year}/{slug}.mdx` and are served at `/blog/{year}/{slug}/`; internal links use that
path. The schema is `src/schemas/blog-collection.ts`; `bun run lint:content` checks the rest, and its
messages name the fix.

## Frontmatter

- `published` (date) and `isPublished` (flag) are separate. A draft keeps `isPublished: false` until
  its publishing PR. A future `published` with `isPublished: true` is a scheduled post: the 06:00
  JST rebuild (`daily-rebuild.yml`) publishes it on that day (`isLive`, `src/lib/posts.ts`). Until then its URL already serves a noindex
  page with only the title and date (not in the sitemap, lists or RSS), so it can be registered
  on an event calendar early.
- `ai` says how much AI did; the intro's last sentence says what for.
- `title` (the `<title>`, OG card and share text) is one plain phrase that says what the post is
  about to someone who knows none of the products, with its search term near the front. At most one
  `｜`; product lists and details go in `description`. `heading` (the on-page H1) keeps the key term
  of `title`.
- `series` must match the other parts letter for letter, or the series links break.
- A new `topic` goes in `src/lib/topics.ts` first, then `bun run emoji:add`. A new `category`
  goes in `CATEGORIES` in `src/config/site.ts`.
- `heroImage` is your own photo and also the og:image; without one the generated OG card is used.

## Body

- Import components at the top of the MDX file; nothing is auto-imported.
- A bare URL on its own line becomes a link card (not inside lists). Do not link an unpublished
  sequel that way: the card fetches a page that does not exist yet. After adding new URLs, run
  `bun run link-cards:warm` and commit `src/data/link-cards.json`.
- A quote's source is a last paragraph `> — [source](url)`.
- `AffiliateCard` `yahoo`: prefer `{ jan: '...' }` (`bun run find:jan` suggests one).
- Tags: reuse one from `/blog/tags/`. Ideas take the common Japanese word (シェル), names their
  official spelling (Ghostty). A renamed tag goes in `RENAMED_TAGS` (`src/lib/tags.ts`).
- Images go in `src/assets/blog/{year}/`; `bun run lint:images` fails on camera, date or GPS EXIF
  (`bun run fix:images` strips it).
