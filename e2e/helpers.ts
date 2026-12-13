import { expect, type Page } from '@playwright/test';

/** Load the homepage and wait until React has taken over the prerendered page and its fonts have settled. */
export async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // The footer is empty in the prerendered HTML and filled once hydration is done (008-D5).
  await expect(page.getByRole('contentinfo', { name: 'Colophon' })).toHaveText(/^© \d{4} /);
  await page.evaluate(() => document.fonts.ready);
}

/** Make Chrome's Prompt API report Gemini Nano as available, so the homepage shows its chat column. */
export async function stubNanoAvailable(page: Page) {
  await page.addInitScript(() => {
    (globalThis as unknown as { LanguageModel: unknown }).LanguageModel = {
      availability: async () => 'available',
      create: async () => {
        throw new Error('not used in e2e');
      },
    };
  });
}
