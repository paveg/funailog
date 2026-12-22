import {
  I18N_CONFIG,
  SUPPORTED_LANGS,
  type SupportedLang,
} from '@/config/site';

export const showDefaultLang = I18N_CONFIG.showDefaultLangInUrl;
export const defaultLang = I18N_CONFIG.defaultLang;

export const ui = {
  ja: {
    'main.title': 'フナイログ',
    'main.description': 'ガジェットやエンジニアリングがメインのライフログ',
    'index.comment': 'このページに、置くべきコンテンツはまだ決まっていません。',
    'index.tagline': '買わない後悔のほうがきっと大きい',
    'index.heroLine1':
      'ガジェット・仕事道具・乗り物、そして技術についても綴る個人メディア。',
    'index.heroLine2':
      'シンプルで気分を上げるモノやエンジニアリングの知見を紹介しています。',
    'index.latestPosts': '最新の記事',
    'index.viewAllPosts': 'すべての記事を見る',
    'blog.description': '記事一覧',
    'blog.index': '記事一覧',
    'tags.index': 'タグ一覧',
    'tags.description': 'タグ一覧ページ',
    'tags.prefix': 'タグ: #',
    'categories.index': 'カテゴリ一覧',
    'categories.description': 'カテゴリ一覧ページ',
    'categories.prefix': 'カテゴリ: ',
    'archive.title': '記事アーカイブ',
    'archive.description': '公開済みの全記事を年別にまとめたアーカイブページ',
    'archive.linkText': '年別アーカイブ',
    'series.prefix': '連載: ',
    'series.description': '連載記事の一覧',
    'series.partsSuffix': '回',
    'content.notfound': 'コンテンツが見つかりませんでした',
    'content.back': 'ブログトップへ戻る',
    'scheduled.suffix': 'に公開予定です。',
    '404.title': '404 ページが見つかりません',
    '404.description': 'お探しのページは見つかりませんでした。',
    '404.back': 'ホームへ戻る',
    // Accessibility
    'a11y.skipToContent': 'コンテンツへスキップ',
    'a11y.scrollToTop': 'ページ上部へ戻る',
    'a11y.readingProgress': '読了率',
    'a11y.externalLink': '外部リンク',
    // Image zoom
    'zoom.title': '画像の拡大表示',
    'zoom.diagram': '図を拡大表示',
    'zoom.enlarge': 'さらに拡大',
    'zoom.close': '閉じる',
    // TOC
    'toc.title': '目次',
    'toc.ariaLabel': '目次',
    // Share
    'share.label': 'シェア',
    'share.x': 'Xでシェア',
    'share.facebook': 'Facebookでシェア',
    'share.hatena': 'はてなブックマークに追加',
    'share.copyLink': 'リンクをコピー',
    'share.copied': 'コピーしました',
    // Related
    'related.title': '関連記事',
    // Article
    'article.updated': '更新',
    'article.minRead': '{min}分で読めます',
    'article.ai.assisted': 'AI を補助に使用',
    'article.ai.drafted': 'AI が下書き・筆者が校正',
    // Footer
    'footer.description':
      'ガジェット・仕事道具・乗り物、そして技術について綴る個人メディア。',
    'footer.descriptionShort': 'ガジェット・道具・乗り物・技術の個人メディア。',
    // Post list / Search
    'postList.count': '{count}本の記事',
    'categories.all': 'すべて',
    'tags.eyebrow': 'タグ',
  },
  en: {
    'main.title': 'Funailog',
    'main.description': 'A lifelog focused on gadgets and engineering',
    'index.comment': 'Content for this page is not yet decided.',
    'index.tagline': 'The regret of not buying is surely greater',
    'index.heroLine1':
      'A personal media about gadgets, work tools, vehicles, and technology.',
    'index.heroLine2':
      'Introducing simple, mood-lifting items and engineering insights.',
    'index.latestPosts': 'Latest Posts',
    'index.viewAllPosts': 'View all posts',
    'blog.description': 'Blog posts',
    'blog.index': 'Blog',
    'tags.index': 'Tags',
    'tags.description': 'Tag list page',
    'tags.prefix': 'Tag: #',
    'categories.index': 'Categories',
    'categories.description': 'Category list page',
    'categories.prefix': 'Category: ',
    'archive.title': 'Archive',
    'archive.description': 'A year-by-year archive of all published posts',
    'archive.linkText': 'Yearly archive',
    'series.prefix': 'Series: ',
    'series.description': 'Posts in this series',
    'series.partsSuffix': ' parts',
    'content.notfound': 'Content not found',
    'content.back': 'Back to blog',
    'scheduled.suffix': ' is the planned publish date.',
    '404.title': '404 Page Not Found',
    '404.description': 'The page you are looking for could not be found.',
    '404.back': 'Back to home',
    // Accessibility
    'a11y.skipToContent': 'Skip to content',
    'a11y.scrollToTop': 'Scroll to top',
    'a11y.readingProgress': 'Reading progress',
    'a11y.externalLink': 'external link',
    // Image zoom
    'zoom.title': 'Enlarged image',
    'zoom.diagram': 'Enlarge diagram',
    'zoom.enlarge': 'Zoom in',
    'zoom.close': 'Close',
    // TOC
    'toc.title': 'Contents',
    'toc.ariaLabel': 'Table of contents',
    // Share
    'share.label': 'Share',
    'share.x': 'Share on X',
    'share.facebook': 'Share on Facebook',
    'share.hatena': 'Save to Hatena Bookmark',
    'share.copyLink': 'Copy link',
    'share.copied': 'Copied',
    // Related
    'related.title': 'Related',
    // Article
    'article.updated': 'updated',
    'article.minRead': '{min} min read',
    'article.ai.assisted': 'AI-assisted',
    'article.ai.drafted': 'AI-drafted, edited by the author',
    // Footer
    'footer.description':
      'A personal media about gadgets, work tools, vehicles, and technology.',
    'footer.descriptionShort': 'Gadgets, tools, vehicles, and tech.',
    // Post list / Search
    'postList.count': '{count} posts',
    'categories.all': 'All',
    'tags.eyebrow': 'Tag',
  },
} as const;

export const supportLangs = SUPPORTED_LANGS;
export type { SupportedLang };
