# src/content/blog/

記事は `src/content/blog/{year}/{slug}.mdx` に置く。
URL は `/blog/{year}/{slug}` で、年がそのまま URL に含まれる（post.id = `{year}/{slug}`）。
内部リンクも年付きパスで書く。

## frontmatter

スキーマの原典は `src/schemas/blog-collection.ts`。ここに書かれた規約より原典を信頼する。

- `published`（公開日）と `isPublished`（公開フラグ）は別項目で、どちらも必須。
  下書きは `isPublished: false` のままにし、公開する PR で `true` に変える。
  `published` が未来の日付なら予約投稿になる。`isPublished: true` でマージしておけば、
  その日（JST）の 06:00 の再ビルド（`daily-rebuild.yml`）で公開される（`isLive`、`src/lib/posts.ts`）。
  予約中の記事は下書きと同じ扱いで、公開記事からリンクすると lint:content がエラーにする。
  ただし URL は先に確保され、公開日まではタイトルと公開予定日だけの noindex ページになる
  （サイトマップ・一覧・RSS には出ない）。イベントのカレンダーに先に URL を登録できる。
- `ai` で AI の関与を示し、何に使ったかは導入の末尾に本文で書く。
- `series` slug は既存 Part 記事の frontmatter を確認して一字一句揃える。
  表記揺れ（`kubernetes-the-hard-way-` と `kubernetes-hard-way-` など）があるとシリーズリンクが切れる。
- A new `topic` goes in `src/lib/topics.ts` first, then `bun run emoji:add` vendors its emoji.
- category を新設する場合は 3 箇所を同時に更新する:
  schema の enum、`src/config/site.ts` の CATEGORIES、`scripts/validate-content.ts` の VALID_CATEGORIES。

## Titles and headings

`title` (the `<title>`) puts the search terms first; details go in `description`. `heading` (the
on-page H1) keeps the key term of `title`. lint:content checks every length.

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

### Tags

Reuse an existing tag (`/blog/tags/`). Ideas take the common Japanese word (シェル), names their
official spelling (Ghostty). Renaming a tag moves its page: add it to `RENAMED_TAGS` in
`src/lib/tags.ts`; tags.test.ts then asks for its 301.

### Body parts

- A quote's source is a last paragraph `> — [source](url)`.
- `heroImage` is your own photo; it is also the og:image. Without one, the generated OG card is used.
- `AffiliateCard` `yahoo`: prefer `{ jan: '...' }` (`bun run find:jan` suggests one) to a hand-made link.

## 執筆の手順

新しい記事は `writing-funailog-articles` スキル（`.claude/skills/`）の工程で書く。

## 文体

執筆時は `.claude/rules/blog-writing-style.md` に従う
（です・ます調、一人称「僕」、括弧内ツッコミ、カテゴリ別テンプレ）。
programming カテゴリの記事は「想定読者」セクションを「はじめに」の直下に置く。
