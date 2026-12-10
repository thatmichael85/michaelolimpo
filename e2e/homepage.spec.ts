import { expect, test, type Page } from '@playwright/test';

// The site's own type families (src/design-system/tokens.css). Every piece of visible homepage text must
// render in one of these, never in a family the page doesn't load (e.g. a design-system theme default).
const SITE_FAMILIES = ['Plus Jakarta Sans', 'Gaegu', 'JetBrains Mono'];

/** First family of each element on the page that directly holds visible text. */
async function textFamilies(page: Page) {
  return page.evaluate(() => {
    const out: { text: string; family: string; weight: string }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const ownText = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join('')
        .trim();
      if (!ownText || el.closest('[aria-hidden="true"], .visually-hidden, script, style, noscript')) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const family = style.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '');
      out.push({ text: ownText.slice(0, 40), family, weight: style.fontWeight });
    }
    return out;
  });
}

test.describe('homepage typography', () => {
  test('001-R9: all visible text uses the site type families', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const offenders = (await textFamilies(page)).filter((t) => !SITE_FAMILIES.includes(t.family));
    expect(offenders, 'text set in a family the site does not define').toEqual([]);
  });

  test('001-R9: every family and weight the homepage uses is actually loaded', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const used = new Set((await textFamilies(page)).map((t) => `${t.family}|${t.weight}`));
    const loaded = new Set(
      await page.evaluate(() =>
        [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/^["']|["']$/g, '')}|${f.weight}`),
      ),
    );
    const missing = [...used].filter((u) => !loaded.has(u));
    expect(missing, 'family|weight rendered without its font file (browser falls back or fakes the weight)').toEqual([]);
  });
});

test.describe('theme toggle placement', () => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    test(`001-R4: the theme toggle does not cover the profile card at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/');
      const toggle = page.getByRole('button', { name: /Current theme/ });
      const card = page.locator('.cartoon-card').first();
      await expect(toggle).toBeVisible();
      await expect(card).toBeVisible();

      const t = (await toggle.boundingBox())!;
      const c = (await card.boundingBox())!;
      const overlaps = t.x < c.x + c.width && t.x + t.width > c.x && t.y < c.y + c.height && t.y + t.height > c.y;
      expect(overlaps, `toggle ${JSON.stringify(t)} overlaps card ${JSON.stringify(c)}`).toBe(false);

      // Still fully on screen and on top (nothing covers its centre).
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x + t.width).toBeLessThanOrEqual(width);
      const hit = await page.evaluate(
        ({ x, y }) => document.elementFromPoint(x, y)?.closest('button')?.getAttribute('aria-label') ?? null,
        { x: t.x + t.width / 2, y: t.y + t.height / 2 },
      );
      expect(hit).toMatch(/Current theme/);
    });
  }

  test('001-R4: the toggle still cycles System → Light → Dark → System', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /Current theme/ });
    await expect(toggle).toHaveAccessibleName(/System/);
    await toggle.click();
    await expect(toggle).toHaveAccessibleName(/Current theme: Light/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await toggle.click();
    await expect(toggle).toHaveAccessibleName(/Current theme: Dark/);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await toggle.click();
    await expect(toggle).toHaveAccessibleName(/System/);
  });
});
