import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  formatYen,
  priceDateLabel,
  rakutenItemFromHref,
  rakutenPrice,
  yahooItemFromHref,
  yahooPrice,
  cheapestYahooHit,
  valueCommerceLink,
  isJan,
} from './prices';

const affiliate = (itemUrl: string): string =>
  `https://hb.afl.rakuten.co.jp/ichiba/566adfbc.5c519b08.566adfbd.1c560841/?pc=${encodeURIComponent(itemUrl)}&link_type=picttext`;

describe('rakutenItemFromHref', () => {
  it('reads the item from an affiliate link', () => {
    expect(
      rakutenItemFromHref(
        affiliate('https://item.rakuten.co.jp/candyhouse/10000006/'),
      ),
    ).toEqual({ shopCode: 'candyhouse', itemId: '10000006' });
  });

  it('reads a plain item URL and lowercases it', () => {
    expect(
      rakutenItemFromHref(
        'https://item.rakuten.co.jp/Aqara/Temperature_Sensor_T1/?s=1',
      ),
    ).toEqual({ shopCode: 'aqara', itemId: 'temperature_sensor_t1' });
  });

  it('gives nothing for other links', () => {
    expect(
      rakutenItemFromHref('https://www.rakuten.co.jp/candyhouse/'),
    ).toBeUndefined();
    expect(
      rakutenItemFromHref('https://item.rakuten.co.jp/candyhouse/'),
    ).toBeUndefined();
    expect(
      rakutenItemFromHref('https://hb.afl.rakuten.co.jp/ichiba/x/'),
    ).toBeUndefined();
    expect(rakutenItemFromHref(affiliate('not a url'))).toBeUndefined();
    expect(rakutenItemFromHref('not a url')).toBeUndefined();
  });
});

describe('rakutenPrice', () => {
  const item = { shopCode: 'candyhouse', itemId: '10000006' };
  const hit = (itemUrl: string, itemPrice: number, availability?: number) => ({
    itemUrl,
    itemPrice,
    availability,
  });

  it('takes the price of the linked item, not the cheapest hit', () => {
    expect(
      rakutenPrice(
        [
          hit('https://item.rakuten.co.jp/other/10000006/', 100, 1),
          hit('https://item.rakuten.co.jp/candyhouse/10000006/', 19800, 1),
        ],
        item,
      ),
    ).toBe(19800);
  });

  it('hides out-of-stock and nonsense prices', () => {
    const url = 'https://item.rakuten.co.jp/candyhouse/10000006/';
    expect(rakutenPrice([hit(url, 19800, 0)], item)).toBeUndefined();
    expect(rakutenPrice([hit(url, 0, 1)], item)).toBeUndefined();
    expect(rakutenPrice([hit(url, 12.5, 1)], item)).toBeUndefined();
    expect(rakutenPrice([hit(url, 19800)], item)).toBe(19800);
  });

  it('gives nothing when the item is not among the hits', () => {
    expect(rakutenPrice([], item)).toBeUndefined();
    expect(
      rakutenPrice(
        [hit('https://item.rakuten.co.jp/candyhouse/1/', 1, 1)],
        item,
      ),
    ).toBeUndefined();
  });
});

describe('formatYen', () => {
  it('groups thousands', () => {
    expect(formatYen(250800)).toBe('¥250,800');
    expect(formatYen(980)).toBe('¥980');
  });

  // Law: the label reads back as the number (naive model: strip ¥ and commas).
  it('round-trips through a naive parser', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 99_999_999 }), (yen) => {
        const label = formatYen(yen);
        expect(label.startsWith('¥')).toBe(true);
        expect(Number(label.slice(1).replaceAll(',', ''))).toBe(yen);
      }),
    );
  });
});

describe('priceDateLabel', () => {
  it('uses the Japan date', () => {
    // 23:30 UTC on 5 Dec is 08:30 JST on 6 Dec.
    expect(priceDateLabel(new Date('2026-12-05T23:30:00Z'))).toBe(
      '12月6日時点',
    );
    expect(priceDateLabel(new Date('2026-12-31T14:59:59Z'))).toBe(
      '12月31日時点',
    );
    expect(priceDateLabel(new Date('2026-12-31T15:00:00Z'))).toBe('1月1日時点');
  });

  // Law: agrees with Intl's Asia/Tokyo calendar (a different implementation).
  it('matches Intl in Asia/Tokyo', () => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Tokyo',
      month: 'numeric',
      day: 'numeric',
    });
    fc.assert(
      fc.property(
        fc.date({
          min: new Date('2000-01-01'),
          max: new Date('2100-01-01'),
          noInvalidDate: true,
        }),
        (date) => {
          const [month, day] = parts.format(date).split('/');
          expect(priceDateLabel(date)).toBe(`${month}月${day}日時点`);
        },
      ),
    );
  });
});

describe('yahooItemFromHref', () => {
  const vc = (itemUrl: string): string =>
    `https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=3766192&pid=1&vc_url=${encodeURIComponent(itemUrl)}`;

  it('reads the item from a ValueCommerce link', () => {
    expect(
      yahooItemFromHref(
        vc('https://store.shopping.yahoo.co.jp/dell/u4025qw.html'),
      ),
    ).toEqual({ sellerId: 'dell', itemId: 'u4025qw' });
  });

  it('reads a plain store URL and lowercases it', () => {
    expect(
      yahooItemFromHref(
        'https://store.shopping.yahoo.co.jp/Dell/U4025QW.html?sc_i=x',
      ),
    ).toEqual({ sellerId: 'dell', itemId: 'u4025qw' });
  });

  it('gives nothing for other links', () => {
    expect(
      yahooItemFromHref('https://store.shopping.yahoo.co.jp/dell/'),
    ).toBeUndefined();
    expect(
      yahooItemFromHref('https://store.shopping.yahoo.co.jp/dell/info'),
    ).toBeUndefined();
    expect(
      yahooItemFromHref('https://shopping.yahoo.co.jp/search?p=x'),
    ).toBeUndefined();
    expect(
      yahooItemFromHref(
        'https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=1',
      ),
    ).toBeUndefined();
    expect(yahooItemFromHref(vc('not a url'))).toBeUndefined();
    expect(yahooItemFromHref('not a url')).toBeUndefined();
  });
});

describe('yahooPrice', () => {
  const item = { sellerId: 'dell', itemId: 'u4025qw' };
  const url = 'https://store.shopping.yahoo.co.jp/dell/u4025qw.html';

  it('takes the price of the linked item, not the cheapest hit', () => {
    expect(
      yahooPrice(
        [
          {
            url: 'https://store.shopping.yahoo.co.jp/film/u4025qw.html',
            price: 8662,
            inStock: true,
          },
          { url, price: 250800, inStock: true },
        ],
        item,
      ),
    ).toBe(250800);
  });

  it('hides out-of-stock and nonsense prices', () => {
    expect(
      yahooPrice([{ url, price: 250800, inStock: false }], item),
    ).toBeUndefined();
    expect(yahooPrice([{ url, price: 0 }], item)).toBeUndefined();
    expect(yahooPrice([{ url, price: 1.5 }], item)).toBeUndefined();
    expect(yahooPrice([{ url, price: 250800 }], item)).toBe(250800);
    expect(yahooPrice([], item)).toBeUndefined();
  });
});

describe('cheapestYahooHit', () => {
  const hit = (price: number, inStock?: boolean) => ({
    url: `https://store.shopping.yahoo.co.jp/s/${price}.html`,
    price,
    inStock,
  });

  it('takes the cheapest in-stock hit with a sane price', () => {
    expect(
      cheapestYahooHit([hit(300, true), hit(100, false), hit(0), hit(200)])
        ?.price,
    ).toBe(200);
    expect(cheapestYahooHit([hit(1.5), hit(100, false)])).toBeUndefined();
    expect(cheapestYahooHit([])).toBeUndefined();
  });

  it('keeps the first of equal prices', () => {
    const first = hit(100);
    expect(cheapestYahooHit([first, { ...hit(100), url: 'x' }])).toBe(first);
  });

  // Law: agrees with a naive model (sort a copy by price, take the first).
  it('matches sorting by price', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            url: fc.string(),
            price: fc.integer({ min: -5, max: 50 }),
            inStock: fc.option(fc.boolean(), { nil: undefined }),
          }),
        ),
        (hits) => {
          const eligible = hits.filter(
            (h) => h.inStock !== false && h.price > 0,
          );
          const model = [...eligible].sort((a, b) => a.price - b.price)[0];
          expect(cheapestYahooHit(hits)?.price).toBe(model?.price);
        },
      ),
    );
  });
});

describe('valueCommerceLink', () => {
  it('builds a MyLink URL that yahooItemFromHref reads back', () => {
    const link = valueCommerceLink(
      '3766192',
      '892767864',
      'https://store.shopping.yahoo.co.jp/dell/u4025qw.html',
    );
    expect(link).toBe(
      'https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=3766192&pid=892767864&vc_url=https%3A%2F%2Fstore.shopping.yahoo.co.jp%2Fdell%2Fu4025qw.html',
    );
    expect(yahooItemFromHref(link)).toEqual({
      sellerId: 'dell',
      itemId: 'u4025qw',
    });
  });
});

describe('isJan', () => {
  it('accepts valid EAN-13 and EAN-8 codes', () => {
    expect(isJan('4905524535815')).toBe(true);
    expect(isJan('4902102072618')).toBe(true);
    expect(isJan('49123456')).toBe(true);
  });

  it('rejects bad check digits, lengths and characters', () => {
    expect(isJan('4905524535816')).toBe(false);
    expect(isJan('490552453581')).toBe(false);
    expect(isJan('49055245358150')).toBe(false);
    expect(isJan('49055245358a5')).toBe(false);
    expect(isJan('')).toBe(false);
  });

  // Law: changing any one digit of a valid code breaks the check.
  it('catches every single-digit change', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 12 }),
        fc.integer({ min: 1, max: 9 }),
        (position, delta) => {
          const valid = '4905524535815';
          const digit = (Number(valid[position]) + delta) % 10;
          const changed =
            valid.slice(0, position) +
            String(digit) +
            valid.slice(position + 1);
          expect(isJan(changed)).toBe(false);
        },
      ),
    );
  });
});
