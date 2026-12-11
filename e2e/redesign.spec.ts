import { expect, test, type Page } from '@playwright/test';
import { openHome, stubNanoAvailable } from './helpers';

// Spec 002: homepage redesign. Each test names the requirement it verifies.

const SCALE = [12, 14, 16, 17, 21, 28, 36]; // 002-R1 type scale, px
const BIO = "I build enterprise products that power Meta's employees to move fast.";
const FATHER = 'Father of 3 kids, drowning in love and work.';
const TOOL_DESC = 'Make a light-up marquee sign for your iPad. Works offline.';

type TextStyle = { text: string; size: number; weight: number; family: string };

/** Font size, weight and family of every visible element that directly holds text inside `scope`. */
async function textStyles(page: Page, scope: string): Promise<TextStyle[]> {
  return page.evaluate((scope) => {
    const out: TextStyle[] = [];
    for (const root of document.querySelectorAll(scope)) {
      for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
        const own = [...el.childNodes]
          .filter((n) => n.nodeType === Node.TEXT_NODE)
          .map((n) => n.textContent ?? '')
          .join('')
          .trim();
        if (!own || el.closest('[aria-hidden="true"], .visually-hidden')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        out.push({
          text: own.slice(0, 40),
          size: parseFloat(cs.fontSize),
          weight: Number(cs.fontWeight),
          family: cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''),
        });
      }
    }
    return out;
  }, scope);
}

/** Computed style of the element that holds exactly `text`. */
async function styleOfText(page: Page, text: string) {
  const el = page.getByText(text, { exact: true });
  await expect(el).toBeVisible();
  return el.evaluate((e) => {
    const cs = getComputedStyle(e);
    return { size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), wordSpacing: parseFloat(cs.wordSpacing) || 0 };
  });
}

/** The banner image currently shown (cross-fade leaves the other theme's image at opacity 0). */
async function visibleBannerBox(page: Page) {
  const read = () => page.locator('img.banner-img').evaluateAll((imgs) =>
    imgs
      .filter((img) => {
        const cs = getComputedStyle(img);
        const r = img.getBoundingClientRect();
        return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.5 && r.width > 0 && r.height > 0;
      })
      .map((img) => {
        const r = img.getBoundingClientRect();
        return { x: r.x, y: r.y + window.scrollY, width: r.width, height: r.height, src: (img as HTMLImageElement).currentSrc || (img as HTMLImageElement).src };
      }),
  );
  // The light/dark cross-fade briefly shows both: wait until it settles on one.
  await expect.poll(async () => (await read()).length, { message: 'exactly one banner image visible' }).toBe(1);
  return (await read())[0];
}

async function profileCardBox(page: Page) {
  const box = (await page.locator('.profile-column .cartoon-card').first().boundingBox())!;
  const scrollY = await page.evaluate(() => window.scrollY);
  return { ...box, y: box.y + scrollY };
}

test.describe('002 type', () => {
  for (const width of [1440, 768]) {
    test(`002-R1: the name is 36px at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openHome(page);
      const size = await page.getByRole('heading', { level: 1 }).evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(size).toBe(36);
    });
  }

  for (const width of [390, 320]) {
    test(`002-R1: the name is at least 28px and on the scale at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await openHome(page);
      const size = await page.getByRole('heading', { level: 1 }).evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      expect(size).toBeGreaterThanOrEqual(28);
      expect(SCALE).toContain(size);
    });
  }

  test('002-R1: every text size on the profile card and footer is on the scale', async ({ page }) => {
    await openHome(page);
    const styles = await textStyles(page, '.profile-column, footer');
    expect(styles.length).toBeGreaterThan(0);
    const off = styles.filter((s) => !SCALE.includes(s.size));
    expect(off, `sizes off the scale ${SCALE.join('/')}`).toEqual([]);
  });

  test('002-R1: bio lines are body copy, 16–17px', async ({ page }) => {
    await openHome(page);
    for (const text of [BIO, FATHER]) {
      const { size } = await styleOfText(page, text);
      expect(size, text).toBeGreaterThanOrEqual(16);
      expect(size, text).toBeLessThanOrEqual(17);
    }
  });

  test('002-R2: the bio line is regular or medium weight, not semibold or bolder', async ({ page }) => {
    await openHome(page);
    const { weight } = await styleOfText(page, BIO);
    expect(weight).toBeGreaterThanOrEqual(400);
    expect(weight).toBeLessThanOrEqual(500);
  });

  test('002-R2: Plus Jakarta Sans is used only at 400, 500, 700 and 800', async ({ page }) => {
    await stubNanoAvailable(page);
    await openHome(page);
    await expect(page.getByRole('region', { name: 'Chat about Michael' })).toBeVisible();
    const styles = await textStyles(page, 'body');
    const off = styles.filter((s) => s.family === 'Plus Jakarta Sans' && ![400, 500, 700, 800].includes(s.weight));
    expect(off).toEqual([]);
  });

  test('002-R3: body copy gets the word-spacing token; headings do not', async ({ page }) => {
    await openHome(page);
    const token = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--word-space-body').trim());
    // Compare as a number: the CSS minifier writes 0.05em as .05em.
    expect(token).toMatch(/^0?\.05(0*)em$/);
    expect(parseFloat(token)).toBeCloseTo(0.05, 5);
    for (const text of [BIO, FATHER, TOOL_DESC]) {
      const { size, wordSpacing } = await styleOfText(page, text);
      expect(wordSpacing, text).toBeCloseTo(size * 0.05, 1);
    }
    const h1Spacing = await page.getByRole('heading', { level: 1 }).evaluate((e) => parseFloat(getComputedStyle(e).wordSpacing) || 0);
    expect(h1Spacing).toBe(0);
  });

  test('002-R13: the page shows Michael\'s bio line', async ({ page }) => {
    await openHome(page);
    await expect(page.getByText(BIO, { exact: true })).toBeVisible();
    await expect(page.getByText('AI Guide & Systems Builder', { exact: true })).toBeVisible();
    await expect(page.getByText(FATHER, { exact: true })).toBeVisible();
  });
});

test.describe('002 hierarchy', () => {
  test('002-R4: the bio is plain text, not a bordered or shadowed box', async ({ page }) => {
    await openHome(page);
    const boxed = await page.locator('.bio-block').evaluate((root) =>
      [root, ...root.querySelectorAll('*')]
        .map((e) => {
          const cs = getComputedStyle(e);
          const border = ['Top', 'Right', 'Bottom', 'Left'].some(
            (side) => parseFloat(cs.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 && cs.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none',
          );
          return { cls: (e as HTMLElement).className, border, shadow: cs.boxShadow !== 'none' };
        })
        .filter((x) => x.border || x.shadow),
    );
    expect(boxed).toEqual([]);
  });

  for (const scheme of ['light', 'dark'] as const) {
    test(`002-R5: only the cards and things you can press carry a shadow (${scheme}, chat shown)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await stubNanoAvailable(page);
      await openHome(page);
      await expect(page.getByRole('region', { name: 'Chat about Michael' })).toBeVisible();
      const offenders = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('body *')]
          .filter((e) => getComputedStyle(e).boxShadow !== 'none')
          .filter((e) => {
            if (e.classList.contains('cartoon-card')) return false;
            if (e.matches('a, button')) return false;
            const kids = [...e.children];
            return !(kids.length === 1 && kids[0].matches('a, button'));
          })
          .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`),
      );
      expect(offenders, 'non-interactive elements with a shadow').toEqual([]);
    });
  }

  test('002-R6: tool links show no emoji tiles', async ({ page }) => {
    await openHome(page);
    await expect(page.locator('.tool-emoji')).toHaveCount(0);
    for (const link of await page.locator('.tools-showcase a').all()) {
      expect(await link.textContent()).not.toMatch(/\p{Emoji_Presentation}/u);
    }
  });

  test('002-R10: no dot grid behind the page, in either theme', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await openHome(page);
      const images = await page.evaluate(() => [document.documentElement, document.body, document.getElementById('root')!].map((e) => getComputedStyle(e).backgroundImage));
      expect(images, scheme).toEqual(['none', 'none', 'none']);
    }
  });
});

test.describe('002 banner', () => {
  for (const width of [1440, 1024]) {
    for (const chat of [false, true]) {
      test(`002-R7: the banner runs wider than the card, behind its top, at ${width}px${chat ? ' with the chat shown' : ''}`, async ({ page }) => {
        if (chat) await stubNanoAvailable(page);
        await page.setViewportSize({ width, height: 900 });
        await openHome(page);
        if (chat) await expect(page.getByRole('region', { name: 'Chat about Michael' })).toBeVisible();
        const banner = await visibleBannerBox(page);
        const card = await profileCardBox(page);
        expect(banner.width).toBeGreaterThan(card.width);
        expect(banner.width).toBeGreaterThanOrEqual(Math.min(960, width));
        // The card overlaps the banner's lower edge: it starts inside the banner and ends below it.
        expect(card.y).toBeGreaterThan(banner.y);
        expect(card.y).toBeLessThan(banner.y + banner.height);
        expect(card.y + card.height).toBeGreaterThan(banner.y + banner.height);
      });
    }
  }

  for (const width of [1440, 1024]) {
    test(`002-R7: the wide banner starts at the very top of the page at ${width}px (as in the approved mockup)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openHome(page);
      const banner = await visibleBannerBox(page);
      expect(banner.y).toBeLessThanOrEqual(1);
      expect(banner.x).toBeLessThanOrEqual(1);
      expect(banner.x + banner.width).toBeGreaterThanOrEqual(width - 1);
    });
  }

  for (const width of [768, 390]) {
    test(`002-R7: below 1024px the banner stays inside the card at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openHome(page);
      const banner = await visibleBannerBox(page);
      const card = await profileCardBox(page);
      expect(banner.x).toBeGreaterThanOrEqual(card.x - 1);
      expect(banner.x + banner.width).toBeLessThanOrEqual(card.x + card.width + 1);
      expect(banner.y).toBeGreaterThanOrEqual(card.y - 1);
    });
  }

  for (const width of [1440, 390]) {
    test(`002-R7: light and dark banners still follow the theme at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: 'light' });
      await openHome(page);
      expect((await visibleBannerBox(page)).src).not.toMatch(/dark/);
      await page.emulateMedia({ colorScheme: 'dark' });
      await expect.poll(async () => (await visibleBannerBox(page)).src).toMatch(/dark/);
    });
  }
});

test.describe('002 links and footer', () => {
  test('002-R8: a GitHub link sits next to LinkedIn and opens GitHub in a new tab', async ({ page }) => {
    await openHome(page);
    const linkedin = page.locator('.linkedin-cta-wrap').getByRole('link', { name: /LinkedIn/ });
    const github = page.locator('.linkedin-cta-wrap').getByRole('link', { name: /GitHub/ });
    await expect(github).toHaveAttribute('href', 'https://github.com/thatmichael85');
    await expect(github).toHaveAttribute('target', '_blank');
    await expect(github).toHaveAccessibleName(/opens on GitHub/);
    const l = (await linkedin.boundingBox())!;
    const g = (await github.boundingBox())!;
    // Next to it: GitHub after LinkedIn. Same row when both fit (wide screens); on a narrow phone GitHub may
    // wrap to the row directly below rather than squeeze the labels (see the "never wrap" test).
    const sameRow = Math.abs(l.y + l.height / 2 - (g.y + g.height / 2)) <= 8;
    const width = page.viewportSize()!.width;
    if (width >= 600) expect(sameRow, 'same row on wide screens').toBe(true);
    if (sameRow) expect(g.x).toBeGreaterThan(l.x);
    else {
      expect(g.y).toBeGreaterThanOrEqual(l.y + l.height);
      expect(g.y - (l.y + l.height)).toBeLessThanOrEqual(24);
    }
  });

  test('006-R1 and 006-R3: icon links keep accessible names and reveal labels on hover and focus', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await openHome(page);
    const linkedin = page.locator('.linkedin-cta-wrap').getByRole('link', { name: /LinkedIn/ });
    const github = page.locator('.linkedin-cta-wrap').getByRole('link', { name: /GitHub/ });
    await expect(linkedin).toHaveAccessibleName('Connect on LinkedIn (opens in a new tab)');
    await expect(github).toHaveAccessibleName('View GitHub profile (opens on GitHub in a new tab)');
    await expect(linkedin.locator('svg')).toBeVisible();
    await expect(github.locator('svg')).toBeVisible();

    const linkedinLabel = linkedin.locator('.social-link-tooltip');
    const githubLabel = github.locator('.social-link-tooltip');
    await expect(linkedinLabel).toBeHidden();
    await expect(githubLabel).toBeHidden();
    await linkedin.hover();
    await expect(linkedinLabel).toBeVisible();
    await github.focus();
    await expect(githubLabel).toBeVisible();
  });

  for (const width of [320, 390, 768, 1440]) {
    for (const chat of [false, true]) {
      test(`006-R4: social links stay between the bio and tools at ${width}px${chat ? ' with chat' : ''}`, async ({ page }) => {
        if (chat) await stubNanoAvailable(page);
        await page.setViewportSize({ width, height: 900 });
        await openHome(page);
        const links = page.locator('.linkedin-cta-wrap');
        const bio = page.locator('.bio-block');
        const tools = page.locator('.tools-showcase');
        const cardBody = page.locator('.card-body');
        const linksBox = (await links.boundingBox())!;
        const bioBox = (await bio.boundingBox())!;
        const toolsBox = (await tools.boundingBox())!;
        const cardBodyBox = (await cardBody.boundingBox())!;
        expect(linksBox.y).toBeGreaterThanOrEqual(bioBox.y + bioBox.height);
        expect(linksBox.y + linksBox.height).toBeLessThanOrEqual(toolsBox.y);
        expect(linksBox.x).toBeGreaterThanOrEqual(cardBodyBox.x);
        expect(linksBox.x + linksBox.width).toBeLessThanOrEqual(cardBodyBox.x + cardBodyBox.width);
        if (chat) await expect(page.getByRole('region', { name: 'Chat about Michael' })).toBeVisible();
      });
    }
  }

  for (const width of [320, 390, 412, 768, 1440]) {
    test(`006-R1: icon buttons stay at least 48px square at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await openHome(page);
      const boxes = await page.locator('.linkedin-cta-wrap a').evaluateAll((links) =>
        links.map((link) => {
          const box = link.getBoundingClientRect();
          return { width: box.width, height: box.height };
        }),
      );
      expect(boxes).toHaveLength(2);
      for (const box of boxes) {
        expect(box.width).toBeGreaterThanOrEqual(48);
        expect(box.height).toBeGreaterThanOrEqual(48);
      }
    });
  }

  test('002-R9: the footer reads "© <year> <host>" in the body font', async ({ page }) => {
    await openHome(page);
    const footer = page.locator('footer');
    await expect(footer).toHaveText(/^© \d{4} \S+$/);
    const family = await footer.evaluate((e) => getComputedStyle(e).fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''));
    expect(family).toBe('Plus Jakarta Sans');
  });
});
