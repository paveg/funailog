// Checks that the Rakuten Ichiba and Yahoo!ショッピング item search credentials
// work: searches one keyword on each and prints the cheapest in-stock hit.
// Prints no secrets.
// Usage: bun run check:prices [keyword]
// Needs RAKUTEN_APPLICATION_ID, RAKUTEN_ACCESS_KEY and YAHOO_CLIENT_ID in the
// environment (.env, which Bun loads, or `op run --env-file=op.env`).
// A store without credentials is skipped, so each can be checked on its own.
// Docs: https://webservice.rakuten.co.jp/documentation/ichiba-item-search
//       https://developer.yahoo.co.jp/webapi/shopping/v3/itemsearch.html

// Rakuten's 2026 API (openapi.rakuten.co.jp) wants a Referer from a site
// registered on the app.
const SITE = 'https://www.funailog.com/';
const RAKUTEN_URL =
  'https://openapi.rakuten.co.jp/ichibams/api/IchibaItem/Search/20260701';
const YAHOO_URL =
  'https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch';

const keyword = process.argv[2] ?? 'Dell U4025QW';
const yen = (n: number): string => `¥${n.toLocaleString('ja-JP')}`;

const fail = async (store: string, response: Response): Promise<never> => {
  console.error(`${store}: HTTP ${response.status}`);
  console.error(await response.text());
  throw new Error(`${store} search failed (see the response above)`);
};

const checkRakuten = async (): Promise<void> => {
  const applicationId = process.env.RAKUTEN_APPLICATION_ID;
  const accessKey = process.env.RAKUTEN_ACCESS_KEY;
  if (!applicationId || !accessKey) {
    console.log(
      'rakuten: skipped (RAKUTEN_APPLICATION_ID or RAKUTEN_ACCESS_KEY not set)',
    );
    return;
  }
  const url = new URL(RAKUTEN_URL);
  url.search = new URLSearchParams({
    applicationId,
    keyword,
    availability: '1',
    sort: '+itemPrice',
    hits: '3',
    formatVersion: '2',
  }).toString();
  const response = await fetch(url, {
    headers: { accessKey, Referer: SITE },
  });
  if (!response.ok) await fail('rakuten', response);
  const { count, Items: items } = (await response.json()) as {
    count?: number;
    Items?: { itemName: string; itemPrice: number; shopName: string }[];
  };
  const top = items?.[0];
  console.log(`rakuten: ok (${count ?? 0} hits)`);
  if (top)
    console.log(`  ${yen(top.itemPrice)} ${top.shopName}: ${top.itemName}`);
};

const checkYahoo = async (): Promise<void> => {
  const appid = process.env.YAHOO_CLIENT_ID;
  if (!appid) {
    console.log('yahoo: skipped (YAHOO_CLIENT_ID not set)');
    return;
  }
  const url = new URL(YAHOO_URL);
  url.search = new URLSearchParams({
    appid,
    query: keyword,
    in_stock: 'true',
    sort: '+price',
    results: '3',
  }).toString();
  const response = await fetch(url);
  if (!response.ok) await fail('yahoo', response);
  const { totalResultsAvailable: total, hits } = (await response.json()) as {
    totalResultsAvailable?: number;
    hits?: { name: string; price: number; seller?: { name?: string } }[];
  };
  const top = hits?.[0];
  console.log(`yahoo: ok (${total ?? 0} hits)`);
  if (top)
    console.log(`  ${yen(top.price)} ${top.seller?.name ?? ''}: ${top.name}`);
};

console.log(`keyword: ${keyword}`);
await checkRakuten();
await checkYahoo();
