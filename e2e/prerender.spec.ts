import { expect, test } from '@playwright/test';
import { openHome } from './helpers';

// 008: the homepage HTML is prerendered at build time and hydrated in the browser.

test.describe('008 prerendered homepage', () => {
  test('008-R5: the served HTML already holds the page text', async ({ request }) => {
    const html = await (await request.get('/')).text();
    expect(html).toMatch(/<div id="root"><.+<\/div>/s);
    expect(html).toContain('<h1');
    expect(html).toContain('Michael Angelo S Olimpo');
    expect(html).toContain('linkedin.com/in/michael-angelo-s-olimpo');
    expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('008-R5: the name, headline and LinkedIn button show', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1, name: 'Michael Angelo S Olimpo' })).toBeVisible();
      await expect(page.getByText('AI Guide & Systems Builder')).toBeVisible();
      await expect(page.getByRole('link', { name: /LinkedIn/i })).toBeVisible();
    });
  });

  test('008-R8: a dark-mode visitor gets the dark theme before the app code runs', async ({ page }) => {
    // Block the homepage bundle, so only the inline <head> script can set the theme.
    await page.route(/\/assets\/main-[^/]+\.js$/, (route) => route.abort());
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('contentinfo', { name: 'Colophon' })).toHaveText('');
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`008-R6: hydrates in ${scheme} mode with no hydration errors`, async ({ page }) => {
      // React's production hydration errors link to react.dev/errors/418 and its neighbours.
      const hydrationError = /hydrat|react\.dev\/errors\/4(1[89]|2\d)/i;
      const errors: string[] = [];
      page.on('pageerror', (e) => hydrationError.test(e.message) && errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error' && hydrationError.test(m.text())) errors.push(m.text());
      });
      await page.emulateMedia({ colorScheme: scheme });
      await openHome(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      await expect(page.getByRole('button', { name: new RegExp(`System \\(${scheme}\\)`) })).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test('008-R6: a stored theme survives hydration', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await openHome(page);
    await expect(page.getByRole('button', { name: /Current theme: Dark/ })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('008-R1/R2: robots.txt and sitemap.xml are served', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain('Sitemap: https://mikeosoft.ai/sitemap.xml');
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain('<loc>https://mikeosoft.ai/</loc>');
  });
});
