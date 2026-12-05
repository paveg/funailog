# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev          # 開発サーバ（localhost のみ。server.host は有効化しない: astro.config.ts のコメント参照）
pnpm build        # prebuild で dist を掃除 → astro build → dist/styleguide を削除
pnpm lint         # 8系統を並列実行: astro check / content validate / eslint / prettier / knip / markdownlint / textlint / tsc
pnpm fix          # prettier, eslint, markdownlint, textlint の自動修正
pnpm test         # vitest（src/lib/*.test.ts のユニットテストのみ）
pnpm test:a11y    # Playwright + axe-core（e2e/a11y.test.ts のみ。汎用 E2E は無い）
```

lint は eslint と tsc だけではない。
knip（未使用ファイル/依存）と textlint（AI 文体検出、MDX 対象）でも落ちる。

## Architecture

Astro 静的ブログ (funailog.com)。
全ページをビルド時に `dist/` へ生成し、Cloudflare Workers の static assets として配信する（`wrangler.json`）。
Cloudflare Pages ではなく、SSR でもない。
`astro.config.ts` に adapter と output 指定が無いのは意図的で、このまま維持する。
`src/pages/api/*` もビルド時に生成される静的ファイルであり、ランタイムエンドポイントではない。

スタイリングは Tailwind v4 の CSS-first 構成。
テーマ（色・フォント・トークン）の実体は `src/styles/theme.css` にあり、そこを編集する。
ルートの `tailwind.config.mjs` はどこからも読み込まれていない残骸で、編集しても何も変わらない（`@config` ディレクティブが無く、未インストールの依存を import している）。

ブログ記事は `src/content/blog/{year}/*.mdx` に年ディレクトリのみで配置する。
日本語のみで、英語コンテンツツリーは存在しない。
ポートフォリオは https://me.funailog.com/ に移した。
`src/content/portfolio/*.yml` は CV の PDF 生成（`pnpm cv`）のためだけに残している。
固定ページは `src/content/page/*.mdx`（about, privacy）、サイトメタデータは `src/content/site/meta.yml`。
新しい記事は `writing-funailog-articles` スキル（`.claude/skills/`）の工程で書く。

ディレクトリ別の規約は各階層の CLAUDE.md にある:
`src/content/blog/`, `src/lib/`, `src/pages/`, `src/styles/`。

## GitHub Actions

`uses:` はすべてコミット SHA に固定し、後ろに `# vX.Y.Z` を書く。タグ指定は `pnpm lint`（`lint:actions`）で落ちる。
新しく足すアクションも最新リリースの SHA を使う。更新は Renovate が SHA ごと行う。

## SEO 契約

PR ごとに `.github/workflows/seo-contract.yml` が main と PR を両方ビルドし（`renew` ブランチへの PR も比較相手は main）、
`scripts/seo-contract.ts` で URL・canonical・og:image・og:url・robots・RSS の guid・sitemap・`_redirects`・dist のファイル一覧を比べる。
消えたページは同じパス（または splat）の 301 があれば通る。title・description・見出しアンカーの変化は警告だけ。
意図した変更（ページ削除、canonical や OG の変更、リダイレクトの変更）は `seo-contract.allow.json` に書いて通す。
判定ロジックは `src/lib/seo-contract.ts`。

サイトの作り直しは長期ブランチ `renew` で進める。機能ごとの PR は `renew` に向け、記事の追加や修正は今まで通り main に出す。
`renew` には main を定期的にマージし、本番の切り替えは `renew` から main への 1 回のマージで行う。

パスエイリアス `@/` は `src/` を指す。
import 順は ESLint が強制する（`pnpm fix` で自動整列）。
