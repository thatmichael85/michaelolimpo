import { afterEach, expect, it, vi } from 'vitest';
import { taggedPage } from './api';
import { listAll } from './download';

vi.mock('./pacer', async original => ({
  ...await original<typeof import('./pacer')>(), makePacer: () => async () => {},
}));
afterEach(() => vi.unstubAllGlobals());

it('requests gallery pages of 50 while bulk download keeps pages of 30', async () => {
  const fetchMock = vi.fn().mockImplementation(async () => Response.json({ data: {
    results: Array.from({ length: 30 }, (_, id) => ({ id, full_url: `https://example.test/${id}.jpg` })),
  } }));
  vi.stubGlobal('fetch', fetchMock);
  const gallery = await taggedPage('mock', 123, 1, 50);
  expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('page_size')).toBe('50');
  // A short page ends pagination when the API omits its next-page indicator.
  expect(gallery.next).toBe(false);
  fetchMock.mockImplementationOnce(async () => Response.json({ data: { results: [], next: null } }));
  await listAll('mock', 123, vi.fn());
  expect(new URL(fetchMock.mock.calls[1][0]).searchParams.get('page_size')).toBe('30');
});

it('005-R2: retains distinct secondary full-res URLs in altUrls while excluding duplicates and thumbnails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        data: {
          results: [
            {
              id: 1,
              full_url: 'https://cdn.example.test/full.png',
              photo_url: 'https://cdn.example.test/photo.png',
              url: 'https://cdn.example.test/full.png',
              thumb_url: 'https://cdn.example.test/thumb.jpg',
              thumb: 'https://cdn.example.test/thumb2.jpg',
              upload_date: '2026-11-27',
            },
          ],
          next: null,
        },
      }),
    ),
  );

  const page = await taggedPage('mock', 123, 1, 30);
  expect(page.results[0].url).toBe('https://cdn.example.test/full.png');
  expect((page.results[0] as { altUrls?: string[] }).altUrls).toEqual(['https://cdn.example.test/photo.png']);
});
