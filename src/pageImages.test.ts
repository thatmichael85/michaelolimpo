import { describe, expect, it } from 'vitest';
import homeHtml from '../index.html?raw';
import downloadPhotosHtml from '../tools/downloadphotos/index.html?raw';

// 007: the tab icon is a small file, and link previews keep a format every preview app shows.

describe('page images (007)', () => {
  it('007-R5: the homepage and Download Photos use the 32px favicon', () => {
    for (const html of [homeHtml, downloadPhotosHtml]) {
      expect(html).toContain('<link rel="icon" type="image/png" href="/assets/favicon-32.png" />');
      expect(html).not.toMatch(/rel="icon"[^>]*avatar/);
    }
  });

  it('007-R6: link-preview images stay PNG or JPEG', () => {
    const og = homeHtml.match(/property="og:image" content="([^"]+)"/)?.[1];
    const twitter = homeHtml.match(/name="twitter:image" content="([^"]+)"/)?.[1];
    const jsonLd = homeHtml.match(/"image":\s*"([^"]+)"/)?.[1];
    for (const url of [og, twitter, jsonLd]) {
      expect(url).toMatch(/^https:\/\/mikeosoft\.ai\/assets\/.+\.(png|jpe?g)$/);
    }
  });
});
