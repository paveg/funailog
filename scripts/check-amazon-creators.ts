// Checks that the Amazon Creators API credentials work: gets a token and asks
// for one product's title and price on amazon.co.jp. Prints no secrets.
// Usage: bun run check:amazon [ASIN]
// Needs AMAZON_CREATORS_CLIENT_ID and AMAZON_CREATORS_CLIENT_SECRET in the
// environment (.env, which Bun loads, or `op run --env-file=...`).
// AMAZON_PARTNER_TAG defaults to the tag in src/content/site/meta.yml.
// Docs: https://affiliate-program.amazon.com/creatorsapi/docs/en-us/get-started/using-curl
import { readFileSync } from 'node:fs';

import { parse } from 'yaml';

// Japan uses the Far East token endpoint (credential version 3.3).
const TOKEN_URL = 'https://api.amazon.co.jp/auth/o2/token';
const GET_ITEMS_URL = 'https://creatorsapi.amazon/catalog/v1/getItems';
const MARKETPLACE = 'www.amazon.co.jp';
// Dell U4025QW, linked from a post.
const DEFAULT_ASIN = 'B0GR4VMWQF';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const meta = parse(readFileSync('src/content/site/meta.yml', 'utf8')) as {
  affiliate?: { amazon?: { associateId?: string } };
};
const partnerTag =
  process.env.AMAZON_PARTNER_TAG ?? meta.affiliate?.amazon?.associateId;
if (!partnerTag) throw new Error('no partner tag');
const asin = process.argv[2] ?? DEFAULT_ASIN;

const tokenResponse = await fetch(TOKEN_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    grant_type: 'client_credentials',
    client_id: required('AMAZON_CREATORS_CLIENT_ID'),
    client_secret: required('AMAZON_CREATORS_CLIENT_SECRET'),
    scope: 'creatorsapi::default',
  }),
});
if (!tokenResponse.ok) {
  console.error(`token: HTTP ${tokenResponse.status}`);
  console.error(await tokenResponse.text());
  throw new Error('could not get a token: check the client ID and secret');
}
const { access_token: accessToken } = (await tokenResponse.json()) as {
  access_token: string;
};
console.log('token: ok');

const itemsResponse = await fetch(GET_ITEMS_URL, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'x-marketplace': MARKETPLACE,
  },
  body: JSON.stringify({
    itemIds: [asin],
    itemIdType: 'ASIN',
    marketplace: MARKETPLACE,
    partnerTag,
    resources: ['itemInfo.title', 'offersV2.listings.price'],
  }),
});
const body = await itemsResponse.text();
if (!itemsResponse.ok) {
  console.error(`getItems: HTTP ${itemsResponse.status}`);
  console.error(body);
  throw new Error('getItems failed (see the response above)');
}

type Item = {
  asin?: string;
  itemInfo?: { title?: { displayValue?: string } };
  offersV2?: {
    listings?: { price?: { money?: { displayAmount?: string } } }[];
  };
};
const result = JSON.parse(body) as {
  itemsResult?: { items?: Item[] };
  errors?: unknown[];
};
const item = result.itemsResult?.items?.[0];
console.log(`getItems: ok (partner tag ${partnerTag})`);
console.log(
  `  ${item?.asin ?? asin}: ${item?.itemInfo?.title?.displayValue ?? '(no title)'}`,
);
console.log(
  `  price: ${item?.offersV2?.listings?.[0]?.price?.money?.displayAmount ?? '(no price returned)'}`,
);
if (result.errors) console.log('errors:', JSON.stringify(result.errors));
