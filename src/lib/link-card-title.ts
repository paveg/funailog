const ERROR_PAGE_TITLES = [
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
  title && !ERROR_PAGE_TITLES.some((pattern) => pattern.test(title))
    ? title
    : undefined;

export const urlLabel = (href: string): string => {
  const url = new URL(href);
  const path = decodeURIComponent(url.pathname).replace(/\/$/, '');
  return `${url.hostname}${path}`;
};
