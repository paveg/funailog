import { devices, expect, test, type Page } from '@playwright/test';

const pages = [
  ['Home', '/'],
  ['Blog listing', '/blog/'],
  ['Category', '/blog/categories/gadgets/'],
  ['Tag index', '/blog/tags/'],
  [
    'Article with tables',
    '/blog/2026/kubernetes-go-disruption-tolerant-workloads/',
  ],
  [
    'Article with affiliate cards',
    '/blog/2026/home-assistant-multi-vendor-integration/',
  ],
  ['Article with SVG charts', '/blog/2026/mbti-labeling-stance/'],
  [
    'Article with a diagram',
    '/blog/2026/eml-single-operator-paper-implementation/',
  ],
] as const;

const MIN_TEXT_PX = 13;
const MIN_TARGET_PX = 44;

const audit = (page: Page) =>
  page.evaluate(
    ({ minText, minTarget }) => {
      const vw = document.documentElement.clientWidth;
      const overflow: string[] = [];
      const smallText: string[] = [];
      const smallTargets: string[] = [];
      const label = (el: Element) =>
        `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}"`;
      const clippedByScroller = (el: Element) => {
        for (let a = el.parentElement; a; a = a.parentElement) {
          if (getComputedStyle(a).overflowX !== 'visible') return true;
        }
        return false;
      };
      for (const el of document.querySelectorAll('body *')) {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (
          !rect.width ||
          style.visibility === 'hidden' ||
          style.display === 'none'
        )
          continue;
        if (el.closest('[aria-hidden="true"], .sr-only')) continue;
        if (rect.right > vw + 0.5 && !clippedByScroller(el))
          overflow.push(label(el));
        const ownText = [...el.childNodes].some(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
        );
        const svg = el.closest('svg');
        const scale = svg ? (svg.getScreenCTM()?.a ?? 1) : 1;
        if (ownText && parseFloat(style.fontSize) * scale < minText)
          smallText.push(label(el));
        const control = el.matches(
          'a[href], button, [role="button"], input, select',
        );
        const inText = el.closest(
          'p, li, td, th, blockquote, figcaption, .post-row-description',
        );
        const block = el.closest('.post-row-link, .prose');
        if (
          control &&
          !inText &&
          !block &&
          rect.height < minTarget &&
          rect.width < minTarget
        ) {
          smallTargets.push(
            `${label(el)} ${Math.round(rect.width)}x${Math.round(rect.height)}`,
          );
        }
      }
      return { overflow, smallText, smallTargets };
    },
    { minText: MIN_TEXT_PX, minTarget: MIN_TARGET_PX },
  );

const phones = [
  [
    'Pixel 7',
    (({ defaultBrowserType: _, ...rest }) => rest)(devices['Pixel 7']),
  ],
  [
    '320px',
    { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true },
  ],
] as const;

for (const [phone, device] of phones) {
  test.describe(phone, () => {
    test.use({ ...device });
    for (const [name, path] of pages) {
      test(`M1 ${name} (${path}) fits a phone`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        const result = await audit(page);
        expect(result.overflow, 'wider than the screen').toEqual([]);
        expect(result.smallText, 'text under 13px').toEqual([]);
        expect(result.smallTargets, 'tap targets under 44px').toEqual([]);
      });
    }
  });
}
