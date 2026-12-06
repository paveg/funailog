# src/content/blog/

記事は `src/content/blog/{year}/{slug}.mdx` に置く。
URL は `/blog/{year}/{slug}` で、年がそのまま URL に含まれる（post.id = `{year}/{slug}`）。
内部リンクも年付きパスで書く。

## frontmatter

スキーマの原典は `src/schemas/blog-collection.ts`。ここに書かれた規約より原典を信頼する。

- `published`（公開日）と `isPublished`（公開フラグ）は別項目で、どちらも必須。
  下書きは `isPublished: false` のままにし、公開する PR で `true` に変える。
- `ai`（AI の関与: `none` / `assisted` / `drafted`）は 2026-12-06 以降に公開する記事で必須。
  記事ヘッダーに表示される。何に使ったかは従来どおり導入の末尾に本文で書く。
- `series` slug は既存 Part 記事の frontmatter を確認して一字一句揃える。
  表記揺れ（`kubernetes-the-hard-way-` と `kubernetes-hard-way-` など）があるとシリーズリンクが切れる。
- `topic` is required: one of `src/lib/topics.ts` (infra, backend, frontend, indie, devenv, ai, desk,
  smarthome, gadgets, life, travel, car). Its emoji is the post's picture on the list thumbnail (posts
  without a hero image) and the OG card. A new topic goes in topics.ts first, then `bun run emoji:add`.
- category を新設する場合は 3 箇所を同時に更新する:
  schema の enum、`src/config/site.ts` の CATEGORIES、`scripts/validate-content.ts` の VALID_CATEGORIES。

## Title and heading lengths

Headings must not wrap on a 390px phone. `bun run lint:content` checks the limits in
`src/lib/heading-rules.ts` (full-width character = 1, other characters = 0.55):

- `title` (the `<title>` and og:title): up to 32. Put the search terms first; details go in `description`.
- `heading` (the on-page H1 and post lists): required, up to 15, one line. Keep the key term of `title`.
- H2: up to 16. H3: up to 18.

Existing posts that break a rule are listed in `heading-rules.allow.json`. Fix a post, then delete its
entry; the check warns about entries that no longer apply. Never add entries for new posts.

## MDX 本文

コンポーネントは MDX 冒頭で明示的に import する。自動 import は無い。

```mdx
import AffiliateCard from '@/components/AffiliateCard.astro';
```

裸 URL を単独行に置くとビルド時にリンクカードへ変換される（リスト内は対象外）。
未公開のシリーズ続編へは単独行 URL を貼らない。存在しないページを fetch してリンクカードが壊れるため、公開前の続編にはテキストで触れる。
新しい外部 URL を含む記事を書いたら `bun run link-cards:warm` を手動で実行し、
`src/data/link-cards.json` の更新をコミットに含める（`public/.cache/embed/*.avif` は git の管理外で、ビルド時に生成される）。
実行しなくてもビルドは通る（ビルド時にライブ fetch する）が、キャッシュを温めた方が再現性が高い。

太字マーカー `**` が本文にそのまま残る崩れは pre-commit の `scripts/validate-content.ts` が検出する。
textlint（AI 文体検出）も MDX に対して走る。

### Number spacing

No space between a number and Japanese text (「3年」, 「89%削減」, 「HTTP 400で」); spaces between
Latin words and Japanese stay. `lint:content` errors on it; `bun run fix:ja` fixes it
(prose only, not code). Rule: `src/lib/ja-spacing.ts`.

### Katakana and tags

One spelling per katakana term: -er/-or/-ar words take ー (サーバー, ブラウザー, コンテナー),
technical -y words do not (メモリ, カテゴリ). `lint:content` errors on the other spelling and
`bun run fix:ja` fixes it. Rule and word list: `src/lib/ja-terms.ts`.

Tags: the common Japanese word for an idea (シェル, パフォーマンス), the official spelling for a
name (Ghostty, Dell). Reuse an existing tag (`/blog/tags/`). Renaming a tag moves its page: add
it to `RENAMED_TAGS` in `src/lib/tags.ts` and its 301 lines to `public/_redirects` (tags.test.ts
checks them). Categories keep their slugs; their labels live in `src/lib/categories.ts`.

### Body parts

- Callouts: `> [!NOTE]` (補足) and `> [!WARNING]` (注意) only, GitHub alert syntax.
- Quote sources: end the quote with a paragraph `> — [source](url)`.
- Tables: two columns stack on a phone; three or more scroll with a sticky first column.
  Keep cells short (validate-content warns over 42 units) and lists at most two levels deep.
- Images: put the file in `src/assets/blog/{year}/` and link it with a relative path, so
  astro:assets sizes it. Remote microCMS / imgix images in Markdown fail lint:content
  (`bun run localize:images` downloads them). `heroImage` is a relative path too; it is also
  the post's og:image, cropped to 1200x630. Without one, the generated OG card is used.
- `AffiliateCard` `image`: import your own photo from src/assets; a store's product image
  stays a URL on the store's server.
- `AffiliateCard` `yahoo`: give `{ jan: '...' }` (the product's JAN; `bun run find:jan` suggests one)
  rather than a hand-made link; the build links the cheapest new, in-stock offer. Never type a `price`.

## 執筆の手順

新しい記事は `writing-funailog-articles` スキル（`.claude/skills/`）の工程で書く。

## 文体

執筆時は `.claude/rules/blog-writing-style.md` に従う
（です・ます調、一人称「僕」、括弧内ツッコミ、カテゴリ別テンプレ）。
programming カテゴリの記事は「想定読者」セクションを「はじめに」の直下に置く。
