// Build-time shop prices for AffiliateCard. Reads credentials from the build
// environment (Workers Builds variables, or .env / op run locally); without
// them every lookup gives nothing and the card shows no price.
// A failed lookup warns and gives nothing: prices never fail the build.
import {
  type RakutenHit,
  type RakutenItem,
  rakutenItemFromHref,
  rakutenPrice,
} from './prices';

const RAKUTEN_URL =
  'https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701';
// Rakuten's 2026 API wants a Referer from a site registered on the app.
const SITE = 'https://www.funailog.com/';
// Rakuten allows about one request a second per app.
const GAP_MS = 1100;

export type ShopPrice = { yen: number; at: Date };

let queue: Promise<unknown> = Promise.resolve();
const throttled = <T>(task: () => Promise<T>): Promise<T> => {
  const run = queue.then(task);
  queue = run
    .catch(() => undefined)
    .then(() => new Promise((resolve) => setTimeout(resolve, GAP_MS)));
  return run;
};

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
  const response = await throttled(() =>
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

const cache = new Map<string, Promise<ShopPrice | undefined>>();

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
  const key = `${item.shopCode}/${item.itemId}`;
  let price = cache.get(key);
  if (!price) {
    price = lookupRakuten(item, keyword);
    cache.set(key, price);
  }
  return price;
};
