import { describe, expect, it } from 'vitest';

import {
  imageExtension,
  isRemoteImage,
  localImageName,
  originalImageUrl,
} from './remote-images';

const MICROCMS =
  'https://images.microcms-assets.io/assets/abc/def/2023-01-06_01-10-29_400%20(2023-01-05T16_15_17.645).jpeg?auto=format';

describe('isRemoteImage', () => {
  it('matches the microCMS and imgix hosts', () => {
    expect(isRemoteImage(MICROCMS)).toBe(true);
    expect(
      isRemoteImage('https://funailog.imgix.net/u4025qw-1.jpeg?auto=format'),
    ).toBe(true);
  });

  it('ignores other hosts, look-alikes and relative paths', () => {
    expect(isRemoteImage('https://example.com/a.png')).toBe(false);
    expect(isRemoteImage('https://funailog.imgix.net.evil.com/a.png')).toBe(
      false,
    );
    expect(isRemoteImage('../../../assets/blog/2023/a.png')).toBe(false);
  });
});

describe('originalImageUrl', () => {
  it('drops the CDN query and keeps the encoded path', () => {
    expect(originalImageUrl(MICROCMS)).toBe(
      'https://images.microcms-assets.io/assets/abc/def/2023-01-06_01-10-29_400%20(2023-01-05T16_15_17.645).jpeg',
    );
  });
});

describe('imageExtension', () => {
  it('takes the extension from the path, normalising jpeg to jpg', () => {
    expect(imageExtension(MICROCMS)).toBe('jpg');
    expect(imageExtension('https://funailog.imgix.net/a.PNG?x=1')).toBe('png');
  });

  it('falls back to the content type', () => {
    expect(
      imageExtension('https://funailog.imgix.net/a', 'image/webp; q=1'),
    ).toBe('webp');
  });

  it('returns undefined when nothing names an image', () => {
    expect(imageExtension('https://funailog.imgix.net/a.txt')).toBeUndefined();
    expect(
      imageExtension('https://funailog.imgix.net/a', 'text/html'),
    ).toBeUndefined();
    expect(imageExtension('https://funailog.imgix.net/a')).toBeUndefined();
  });
});

describe('localImageName', () => {
  it('numbers images per post with two digits', () => {
    expect(localImageName('2023/travel-hokkaido-1', 3, 'jpg')).toBe(
      'blog/2023/travel-hokkaido-1/03.jpg',
    );
    expect(localImageName('2024/x', 12, 'png')).toBe('blog/2024/x/12.png');
  });
});
