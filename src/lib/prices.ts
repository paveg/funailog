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

export type YahooItem = {
  /** Store ID, the first path segment of store.shopping.yahoo.co.jp. */
  sellerId: string;
  /** Item ID, the page name without .html. */
  itemId: string;
};

export type YahooHit = {
  url: string;
  price: number;
  inStock?: boolean | undefined;
};

const YAHOO_STORE_HOST = 'store.shopping.yahoo.co.jp';

const parseYahooUrl = (value: string): YahooItem | undefined => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.hostname !== YAHOO_STORE_HOST) return undefined;
  const [sellerId, page] = url.pathname.split('/').filter(Boolean);
  const itemId = page?.replace(/\.html$/, '');
  if (!sellerId || !itemId || itemId === page) return undefined;
  return { sellerId: sellerId.toLowerCase(), itemId: itemId.toLowerCase() };
};

/**
 * The Yahoo!ショッピング item a link points to: a plain store item URL, or a
 * ValueCommerce link (ck.jp.ap.valuecommerce.com) whose `vc_url` holds one.
 */
export const yahooItemFromHref = (href: string): YahooItem | undefined => {
  const direct = parseYahooUrl(href);
  if (direct) return direct;
  try {
    const target = new URL(href).searchParams.get('vc_url');
    return target ? parseYahooUrl(target) : undefined;
  } catch {
    return undefined;
  }
};

/** The in-stock price of the linked item among search hits, if any. */
export const yahooPrice = (
  hits: readonly YahooHit[],
  item: YahooItem,
): number | undefined => {
  const hit = hits.find((candidate) => {
    const found = parseYahooUrl(candidate.url);
    return found?.sellerId === item.sellerId && found.itemId === item.itemId;
  });
  if (!hit || hit.inStock === false) return undefined;
  return Number.isInteger(hit.price) && hit.price > 0 ? hit.price : undefined;
};

/** The cheapest new, in-stock hit with a sane price (JAN searches match one product). */
export const cheapestYahooHit = (
  hits: readonly YahooHit[],
): YahooHit | undefined =>
  hits
    .filter(
      (hit) =>
        hit.inStock !== false && Number.isInteger(hit.price) && hit.price > 0,
    )
    .reduce<
      YahooHit | undefined
    >((best, hit) => (best && best.price <= hit.price ? best : hit), undefined);

/** A ValueCommerce MyLink URL to `target`. */
export const valueCommerceLink = (
  sid: string,
  pid: string,
  target: string,
): string => {
  const url = new URL('https://ck.jp.ap.valuecommerce.com/servlet/referral');
  url.search = new URLSearchParams({ sid, pid, vc_url: target }).toString();
  return url.toString();
};

/** A JAN (EAN-13 or EAN-8) with a valid check digit. */
export const isJan = (value: string): boolean => {
  if (!/^(\d{8}|\d{13})$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop() ?? 0;
  const sum = digits
    .reverse()
    .reduce(
      (total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1),
      0,
    );
  return (10 - (sum % 10)) % 10 === check;
};
