import { describe, expect, it } from 'vitest';

import { urlLabel, usableTitle } from './link-card-title';

describe('usableTitle', () => {
  it('LT1: keeps a real page title', () => {
    expect(usableTitle('Insta360 Flow')).toBe('Insta360 Flow');
  });

  it.each([
    undefined,
    '',
    'Error: 404',
    '404 Not Found | PREDUCTS',
    '404 ページが見つかりません | フナイログ',
    'Just a moment...',
    'Attention Required! | Cloudflare',
    'Access Denied',
  ])('LT2: drops error pages and bot walls (%s)', (title) => {
    expect(usableTitle(title)).toBeUndefined();
  });
});

describe('urlLabel', () => {
  it('LT3: shows host and decoded path without query or trailing slash', () => {
    expect(urlLabel('https://example.com/a/%E3%83%86/?q=1#x')).toBe(
      'example.com/a/テ',
    );
  });
});
