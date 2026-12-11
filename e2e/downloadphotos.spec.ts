import { expect, test } from '@playwright/test';

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

test.describe('ChildFirst Photo Export — retry failed downloads (spec 003)', () => {
  test('003-R1, 003-R2, 003-R3, 003-R8: signs in, surfaces failed photo diagnostics + Retry these failed ones, and retries only failed photos in-place', async ({
    page,
  }) => {
    // Stub Chrome's File System Access API with an in-memory folder containing 2 already-saved photos.
    await page.addInitScript(() => {
      const aliceFiles = new Map<string, Blob>([
        ['2025-03-01_1.jpg', new Blob(['already-1'])],
        ['2025-03-02_2.jpg', new Blob(['already-2'])],
      ]);
      let pickerCalls = 0;

      const aliceHandle = {
        async getFileHandle(name: string, opts?: { create?: boolean }) {
          if (!aliceFiles.has(name) && !opts?.create) {
            throw new DOMException('Not found', 'NotFoundError');
          }
          return {
            async getFile() {
              const b = aliceFiles.get(name);
              if (!b) throw new DOMException('Not found', 'NotFoundError');
              return new File([b], name);
            },
            async createWritable() {
              let pending: Blob | null = null;
              return {
                async write(data: Blob) {
                  pending = data;
                },
                async close() {
                  if (pending) aliceFiles.set(name, pending);
                },
              };
            },
          };
        },
      };

      const win = window as unknown as {
        __e2eSavedNames: () => string[];
        __e2ePickerCalls: () => number;
        showDirectoryPicker: () => Promise<unknown>;
      };
      win.__e2eSavedNames = () => Array.from(aliceFiles.keys()).sort();
      win.__e2ePickerCalls = () => pickerCalls;
      win.showDirectoryPicker = async () => {
        pickerCalls++;
        return {
          async getDirectoryHandle(name: string) {
            if (name !== 'Alice') throw new Error('Unexpected child folder: ' + name);
            return aliceHandle;
          },
        };
      };
    });

    let failBrokenPhoto = true;
    let bulkListingCalls = 0;
    const cdnHits: string[] = [];

    await page.route('https://v2.taidii.com/jwt-token-auth/', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          token: 'e2e-jwt',
          user: { children: [{ id: 101, fullname: 'Alice' }] },
        }),
      });
    });

    await page.route('https://v2.taidii.com/api/portfoliov3/student_photos/by_month/**', async (route) => {
      const url = new URL(route.request().url());
      // Gallery uses page_size=50; bulk download uses page_size=30.
      if (url.searchParams.get('page_size') === '30') bulkListingCalls++;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          data: {
            count: 4,
            next: null,
            results: [
              { id: 1, upload_date: '2025-03-01', full_url: 'https://cdn.example.test/1.jpg' },
              { id: 2, upload_date: '2025-03-02', full_url: 'https://cdn.example.test/2.jpg' },
              { id: 3, upload_date: '2025-03-03', full_url: 'https://cdn.example.test/3.jpg' },
              {
                id: 991,
                upload_date: '2023-08-15',
                full_url: 'https://cdn.example.test/991.jpg',
                thumb_url: 'https://cdn.example.test/991-thumb.jpg',
              },
            ],
          },
        }),
      });
    });

    await page.route('https://cdn.example.test/**', async (route) => {
      const url = route.request().url();
      // Only count full-photo download fetches (ignore gallery <img> thumb loads)
      if (!url.endsWith('-thumb.jpg') && route.request().resourceType() === 'fetch') {
        cdnHits.push(url);
      }
      if (url.endsWith('/991.jpg') && failBrokenPhoto) {
        await route.fulfill({
          status: 404,
          headers: { 'access-control-allow-origin': '*' },
          body: 'Not Found',
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'access-control-allow-origin': '*' },
        body: TINY_PNG,
      });
    });

    await page.goto('/tools/downloadphotos/');
    await page.getByLabel('Username or email').fill('demo-parent');
    await page.locator('input[name="password"]').fill('secret');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: "Your child's photos" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry these failed ones' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Download all photos…' }).click();

    const retryBtn = page.getByRole('button', { name: 'Retry these failed ones' });
    await expect(retryBtn).toBeVisible();
    await expect(page.getByText('Done — 1 saved, 2 already had, 1 failed.')).toBeVisible();

    // Diagnostics list identifies the exact failed photo, status code, and external links (003-R8).
    const failedList = page.getByRole('list', { name: 'Failed photos' });
    await expect(failedList).toContainText('2023-08-15_991.jpg');
    await expect(failedList).toContainText('HTTP 404 (file not found on ChildFirst)');
    await expect(failedList.getByRole('link', { name: 'Open photo ↗' })).toHaveAttribute(
      'href',
      'https://cdn.example.test/991.jpg',
    );
    await expect(failedList.getByRole('link', { name: 'Thumbnail ↗' })).toHaveAttribute(
      'href',
      'https://cdn.example.test/991-thumb.jpg',
    );
    expect(bulkListingCalls).toBe(1);

    // Now let photo 991 succeed and click "Retry these failed ones".
    failBrokenPhoto = false;
    cdnHits.length = 0;
    await retryBtn.click();

    await expect(page.getByText('Done — 1 saved.')).toBeVisible();
    await expect(retryBtn).toHaveCount(0);
    await expect(failedList).toHaveCount(0);

    // Retried ONLY the 1 failed photo without re-opening the folder picker or re-listing pages (003-R3).
    expect(bulkListingCalls).toBe(1);
    expect(cdnHits).toEqual(['https://cdn.example.test/991.jpg']);
    expect(await page.evaluate(() => (window as unknown as { __e2ePickerCalls: () => number }).__e2ePickerCalls())).toBe(
      1,
    );
    expect(
      await page.evaluate(() => (window as unknown as { __e2eSavedNames: () => string[] }).__e2eSavedNames()),
    ).toEqual(['2023-08-15_991.jpg', '2025-03-01_1.jpg', '2025-03-02_2.jpg', '2025-03-03_3.jpg']);
  });

  test('005-R1, 005-R3: downloads a Page-1 PNG cached without CORS by <img>, and clearly diagnoses genuine CORS blocks', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => {
      const files = new Map<string, Blob>();
      const dir = {
        async getFileHandle(name: string, opts?: { create?: boolean }) {
          if (!files.has(name) && !opts?.create) throw new DOMException('Not found', 'NotFoundError');
          return {
            async getFile() {
              const b = files.get(name);
              if (!b) throw new DOMException('Not found', 'NotFoundError');
              return new File([b], name);
            },
            async createWritable() {
              let pending: Blob | null = null;
              return {
                async write(data: Blob) {
                  pending = data;
                },
                async close() {
                  if (pending) files.set(name, pending);
                },
              };
            },
          };
        },
      };
      const win = window as unknown as {
        __e2eSavedNames: () => string[];
        showDirectoryPicker: () => Promise<unknown>;
      };
      win.__e2eSavedNames = () => Array.from(files.keys()).sort();
      win.showDirectoryPicker = async () => ({
        async getDirectoryHandle() {
          return dir;
        },
      });
    });

    await page.route('https://v2.taidii.com/jwt-token-auth/', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          token: 'e2e-jwt',
          user: { children: [{ id: 101, fullname: 'Alice' }] },
        }),
      });
    });

    await page.route('https://v2.taidii.com/api/portfoliov3/student_photos/by_month/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          data: {
            count: 2,
            next: null,
            results: [
              // 1) Page-1 PNG where thumb_url === full_url, reproducing S3/CloudFront non-Origin <img> cache poisoning
              {
                id: 4201,
                upload_date: '2026-11-27',
                full_url: 'https://cdn.example.test/page1-shared.png',
                thumb_url: 'https://cdn.example.test/page1-shared.png',
              },
              // 2) Photo on a bucket that genuinely never sends Access-Control-Allow-Origin even when Origin is sent
              {
                id: 4202,
                upload_date: '2026-11-28',
                full_url: 'https://no-cors.example.test/strict.png',
                thumb_url: 'https://no-cors.example.test/strict.png',
              },
            ],
          },
        }),
      });
    });

    let page1FetchHitsWithOrigin = 0;
    await page.route('https://cdn.example.test/page1-shared.png', async (route) => {
      const hasOrigin = !!route.request().headers()['origin'];
      if (route.request().resourceType() === 'fetch' && hasOrigin) {
        page1FetchHitsWithOrigin++;
      }
      // Like real media.taidii.com (S3 + CloudFront): omit CORS and Vary when <img> requests without Origin!
      const headers: Record<string, string> = {
        'cache-control': 'public, max-age=3600',
      };
      if (hasOrigin) {
        headers['access-control-allow-origin'] = '*';
        headers['vary'] = 'Origin';
      }
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers,
        body: TINY_PNG,
      });
    });

    await page.route('https://no-cors.example.test/strict.png', async (route) => {
      // Simulate genuine CORS block on fetch() while <img> loads the PNG cleanly.
      if (route.request().resourceType() === 'fetch') {
        await route.abort('failed');
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        headers: { 'cache-control': 'no-cache' },
        body: TINY_PNG,
      });
    });

    await page.goto('/tools/downloadphotos/');
    await page.getByLabel('Username or email').fill('demo-parent');
    await page.locator('input[name="password"]').fill('secret');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // Wait until Gallery has loaded the Page-1 <img> thumbnails (warming Chrome's HTTP cache without Origin!)
    await expect(page.locator('.cf-thumb img').first()).toBeVisible();
    await page.waitForFunction(() =>
      Array.from(document.querySelectorAll<HTMLImageElement>('.cf-thumb img')).every((img) => img.complete),
    );

    await page.getByRole('button', { name: 'Download all photos…' }).click();

    // page1-shared.png MUST bypass Chrome's cached <img> entry via cache: 'no-store' (1 saved),
    // while strict.png fails with a clear CORS diagnosis!
    await expect(page.getByText('Done — 1 saved, 1 failed.')).toBeVisible({ timeout: 45_000 });
    expect(page1FetchHitsWithOrigin).toBe(1);
    expect(
      await page.evaluate(() => (window as unknown as { __e2eSavedNames: () => string[] }).__e2eSavedNames()),
    ).toEqual(['2026-11-27_4201.png']);

    const failedList = page.getByRole('list', { name: 'Failed photos' });
    await expect(failedList).toContainText('2026-11-28_4202.png');
    await expect(failedList).toContainText(
      'Blocked by ChildFirst CORS — photo exists; click Open photo ↗ and Save Image As',
    );
  });
});
