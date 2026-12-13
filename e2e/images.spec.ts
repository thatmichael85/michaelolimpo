import { test, expect, type Page } from '@playwright/test';
import { openHome } from './helpers';

// 007: lighter homepage images. Only the current theme's banner downloads on load.

function trackImages(page: Page) {
  const urls: string[] = [];
  page.on('request', (req) => {
    if (req.resourceType() === 'image') urls.push(new URL(req.url()).pathname);
  });
  return urls;
}

test.describe('007 images', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`007-R1/R2/R4: in ${scheme} mode the page downloads only the ${scheme} banner, as WebP`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      const urls = trackImages(page);
      await openHome(page);
      await page.waitForLoadState('networkidle');
      const banners = urls.filter((u) => u.includes('/assets/banner'));
      const expected = scheme === 'dark' ? '/assets/banner-dark.webp' : '/assets/banner.webp';
      expect([...new Set(banners)]).toEqual([expected]);
      expect(urls).toContain('/assets/avatar.webp');
      expect(urls.some((u) => u.endsWith('.png') && u.startsWith('/assets/') && u !== '/assets/favicon-32.png')).toBe(false);
    });
  }

  test('007-R3: switching theme loads the other banner and shows it', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    const urls = trackImages(page);
    await openHome(page);
    await page.waitForLoadState('networkidle');
    expect(urls).not.toContain('/assets/banner-dark.webp');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect.poll(() => urls.includes('/assets/banner-dark.webp')).toBe(true);
    const shown = page.locator('img.banner-img-dark:visible').first();
    await expect.poll(() => shown.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  });
});
