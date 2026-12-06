import type { CollectionEntry } from 'astro:content';

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** `published` is a calendar day (YAML date, UTC midnight); "today" is the day in JST. */
const jstToday = (now: Date): string =>
  new Date(now.getTime() + JST_OFFSET_MS).toISOString().slice(0, 10);

/**
 * A post is live once `isPublished` is true and its `published` day has come in JST.
 * A future `published` schedules the post: the daily rebuild (06:00 JST) publishes it.
 */
export const isLive = (
  data: { isPublished: boolean; published: Date },
  now: Date = new Date(),
): boolean =>
  data.isPublished &&
  data.published.toISOString().slice(0, 10) <= jstToday(now);

/**
 * A scheduled post (published, day not yet come) already has its URL: it renders a
 * noindex "coming on {date}" page, so links shared ahead of time (event calendars) work.
 */
export const isScheduled = (
  data: { isPublished: boolean; published: Date },
  now: Date = new Date(),
): boolean => data.isPublished && !isLive(data, now);

/**
 * dev サーバ実行中は下書きと予約中の記事も含めて返す。
 * production ビルドでは公開日を迎えた公開記事のみ。
 */
export function isVisible(post: CollectionEntry<'blog'>): boolean {
  return import.meta.env.DEV || isLive(post.data);
}

/** Posts that get a page: visible ones, plus scheduled ones as placeholders. */
export const hasPage = (post: CollectionEntry<'blog'>): boolean =>
  isVisible(post) || isScheduled(post.data);

export const displayHeading = (data: {
  title: string;
  heading?: string | undefined;
}): string => data.heading ?? data.title;
