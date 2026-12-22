import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const withImages = '/blog/2026/unifi-network-vlan-wifi7/';

test.use({ viewport: { width: 390, height: 844 } });

test('Z1 an article image opens in a dialog, enlarges and closes', async ({
  page,
}) => {
  await page.goto(withImages);
  const dialog = page.getByRole('dialog', { name: '画像の拡大表示' });
  const trigger = page.getByRole('button', { name: /回線から端末まで/ });
  await trigger.press('Enter');
  const view = dialog.getByRole('img', { name: /回線から端末まで/ });
  await expect(view).toBeInViewport({ ratio: 1 });

  const results = await new AxeBuilder({ page })
    .include('#image-zoom')
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  expect(results.violations).toEqual([]);

  const size = dialog.getByRole('button', { name: 'さらに拡大' });
  await size.click();
  await expect(size).toHaveAttribute('aria-pressed', 'true');
  expect((await view.boundingBox())?.width).toBeGreaterThan(390);

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('Z2 a tall image keeps its shape on a wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/blog/2026/tensorlift-launch/');
  await page.locator('article button:has(> img)').first().click();
  const dialog = page.getByRole('dialog', { name: '画像の拡大表示' });
  await expect(
    dialog.getByRole('button', { name: 'さらに拡大' }),
  ).toBeVisible();
  const view = dialog.getByRole('img');
  await expect(view).toBeInViewport({ ratio: 1 });
  const { shown, natural } = await view.evaluate(async (el) => {
    const img = el as HTMLImageElement;
    await img.decode();
    return {
      shown: img.width / img.height,
      natural: img.naturalWidth / img.naturalHeight,
    };
  });
  expect(shown).toBeCloseTo(natural, 1);
});
