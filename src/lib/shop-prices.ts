// Build-time shop prices (Rakuten, Yahoo!ショッピング) for AffiliateCard. Reads credentials from the build
// environment (Workers Builds variables, or .env / op run locally); without
// them every lookup gives nothing and the card shows no price.
// A failed lookup warns and gives nothing: prices never fail the build.
import {
  type RakutenHit,
  type RakutenItem,
  rakutenItemFromHref,
  rakutenPrice,
  type YahooHit,
  type YahooItem,
  yahooItemFromHref,
  yahooPrice,
} from './prices';

const RAKUTEN_URL =
  'https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701';
// Rakuten's 2026 API wants a Referer from a site registered on the app.
const SITE = 'https://www.funailog.com/';
const YAHOO_URL =
  'https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch';
// Both shops allow about one request a second per app.
const GAP_MS = 1100;

export type ShopPrice = { yen: number; at: Date };

const throttle = () => {
  let queue: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>): Promise<T> => {
    const run = queue.then(task);
    queue = run
      .catch(() => undefined)
      .then(() => new Promise((resolve) => setTimeout(resolve, GAP_MS)));
    return run;
  };
};
const rakutenQueue = throttle();
const yahooQueue = throttle();

const searchRakuten = async (
  params: Record<string, string>,
  applicationId: string,
  accessKey: string,
): Promise<RakutenHit[]> => {
  const url = new URL(RAKUTEN_URL);
  url.search = new URLSearchParams({
    applicationId,
    formatVersion: '2',
    hits: '30',
    ...params,
  }).toString();
  const response = await rakutenQueue(() =>
    fetch(url, { headers: { accessKey, Referer: SITE } }),
  );
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as { Items?: RakutenHit[] };
  return body.Items ?? [];
};

const lookupRakuten = async (
  item: RakutenItem,
  keyword: string,
): Promise<ShopPrice | undefined> => {
  const applicationId = process.env.RAKUTEN_APPLICATION_ID;
  const accessKey = process.env.RAKUTEN_ACCESS_KEY;
  if (!applicationId || !accessKey) return undefined;
  try {
    // The item code is usually shop:item; when it is not, search the shop.
    let yen = rakutenPrice(
      await searchRakuten(
        { itemCode: `${item.shopCode}:${item.itemId}` },
        applicationId,
        accessKey,
      ),
      item,
    );
    yen ??= rakutenPrice(
      await searchRakuten(
        { shopCode: item.shopCode, keyword },
        applicationId,
        accessKey,
      ),
      item,
    );
    if (yen === undefined) {
      console.warn(
        `[prices] rakuten ${item.shopCode}/${item.itemId}: no in-stock price`,
      );
      return undefined;
    }
    return { yen, at: new Date() };
  } catch (error) {
    console.warn(
      `[prices] rakuten ${item.shopCode}/${item.itemId}: ${String(error)}`,
    );
    return undefined;
  }
};

const searchYahoo = async (
  sellerId: string,
  query: string,
  appid: string,
): Promise<YahooHit[]> => {
  const url = new URL(YAHOO_URL);
  url.search = new URLSearchParams({
    appid,
    seller_id: sellerId,
    query,
    condition: 'new',
    results: '50',
  }).toString();
  const response = await yahooQueue(() => fetch(url));
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = (await response.json()) as { hits?: YahooHit[] };
  return body.hits ?? [];
};

const lookupYahoo = async (
  item: YahooItem,
  keyword: string,
): Promise<ShopPrice | undefined> => {
  const appid = process.env.YAHOO_CLIENT_ID;
  if (!appid) return undefined;
  try {
    const yen = yahooPrice(
      await searchYahoo(item.sellerId, keyword, appid),
      item,
    );
    if (yen === undefined) {
      console.warn(
        `[prices] yahoo ${item.sellerId}/${item.itemId}: no in-stock price`,
      );
      return undefined;
    }
    return { yen, at: new Date() };
  } catch (error) {
    console.warn(
      `[prices] yahoo ${item.sellerId}/${item.itemId}: ${String(error)}`,
    );
    return undefined;
  }
};

const cache = new Map<string, Promise<ShopPrice | undefined>>();

const cached = (
  key: string,
  lookup: () => Promise<ShopPrice | undefined>,
): Promise<ShopPrice | undefined> => {
  let price = cache.get(key);
  if (!price) {
    price = lookup();
    cache.set(key, price);
  }
  return price;
};

/**
 * The current price of the Rakuten item an AffiliateCard links to.
 * `keyword` (the card's title) narrows the fallback shop search.
 */
export const rakutenPriceForHref = (
  href: string,
  keyword: string,
): Promise<ShopPrice | undefined> => {
  const item = rakutenItemFromHref(href);
  if (!item) return Promise.resolve(undefined);
  return cached(`rakuten/${item.shopCode}/${item.itemId}`, () =>
    lookupRakuten(item, keyword),
  );
};

/**
 * The current price of the Yahoo!ショッピング item an AffiliateCard links to.
 * `keyword` (the card's title) is searched within the item's store.
 */
export const yahooPriceForHref = (
  href: string,
  keyword: string,
): Promise<ShopPrice | undefined> => {
  const item = yahooItemFromHref(href);
  if (!item) return Promise.resolve(undefined);
  return cached(`yahoo/${item.sellerId}/${item.itemId}`, () =>
    lookupYahoo(item, keyword),
  );
};
