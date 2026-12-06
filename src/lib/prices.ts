// Pure helpers for build-time shop prices (AffiliateCard).
// The network calls live in shop-prices.ts.

export type RakutenItem = {
  /** Shop code, the first path segment of item.rakuten.co.jp. */
  shopCode: string;
  /** Item management number, the second path segment. */
  itemId: string;
};

export type RakutenHit = {
  itemUrl: string;
  itemPrice: number;
  /** 1 = in stock, 0 = out of stock. */
  availability?: number | undefined;
};

const ITEM_HOST = 'item.rakuten.co.jp';

const parseItemUrl = (value: string): RakutenItem | undefined => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.hostname !== ITEM_HOST) return undefined;
  const [shopCode, itemId] = url.pathname.split('/').filter(Boolean);
  if (!shopCode || !itemId) return undefined;
  return { shopCode: shopCode.toLowerCase(), itemId: itemId.toLowerCase() };
};

/**
 * The Rakuten item a link points to: a plain item.rakuten.co.jp URL, or an
 * affiliate link (hb.afl.rakuten.co.jp) whose `pc` parameter holds one.
 */
export const rakutenItemFromHref = (href: string): RakutenItem | undefined => {
  const direct = parseItemUrl(href);
  if (direct) return direct;
  try {
    const pc = new URL(href).searchParams.get('pc');
    return pc ? parseItemUrl(pc) : undefined;
  } catch {
    return undefined;
  }
};

/** The in-stock price of the linked item among search hits, if any. */
export const rakutenPrice = (
  hits: readonly RakutenHit[],
  item: RakutenItem,
): number | undefined => {
  const hit = hits.find((candidate) => {
    const found = parseItemUrl(candidate.itemUrl);
    return found?.shopCode === item.shopCode && found.itemId === item.itemId;
  });
  if (!hit || hit.availability === 0) return undefined;
  return Number.isInteger(hit.itemPrice) && hit.itemPrice > 0
    ? hit.itemPrice
    : undefined;
};

/** ¥12,980 */
export const formatYen = (yen: number): string =>
  `¥${yen.toLocaleString('ja-JP')}`;

/** 12月6日時点, in Japan time. */
export const priceDateLabel = (date: Date): string => {
  const jst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  return `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
};
