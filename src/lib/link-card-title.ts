/**
 * A fetched page title worth showing on a link card. Error pages and bot
 * walls ("Error: 404", "Just a moment...") are not: the card shows the URL.
 */
const UNUSABLE = [
  /^\s*$/,
  /^error\b/i,
  /^\s*40[34]\b/,
  /not found/i,
  /ページが見つかりません/,
  /access denied/i,
  /just a moment/i,
  /attention required/i,
];

export const usableTitle = (title: string | undefined): string | undefined =>
  title && !UNUSABLE.some((pattern) => pattern.test(title)) ? title : undefined;

/** The card's fallback label: host and path, without the query or hash. */
export const urlLabel = (href: string): string => {
  const url = new URL(href);
  const path = decodeURIComponent(url.pathname).replace(/\/$/, '');
  return `${url.hostname}${path}`;
};
