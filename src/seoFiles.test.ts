import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import homeHtml from '../index.html?raw';
import marqueeHtml from '../tools/marquee/index.html?raw';
import downloadPhotosHtml from '../tools/downloadphotos/index.html?raw';

// 008-R1, 008-R2: search engines get a robots.txt and a sitemap of the built pages.

const read = (path: string) => readFileSync(resolve(__dirname, '..', path), 'utf8');
const canonical = (html: string) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];

describe('search files (008)', () => {
  it('008-R1: robots.txt allows everything and names the sitemap', () => {
    const robots = read('public/robots.txt');
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
    expect(robots).toMatch(/^Sitemap: https:\/\/mikeosoft\.ai\/sitemap\.xml$/m);
  });

  it('008-R2: sitemap.xml lists exactly the canonical URLs of the built pages', () => {
    const sitemap = read('public/sitemap.xml');
    expect(sitemap).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const pages = [homeHtml, marqueeHtml, downloadPhotosHtml].map(canonical);
    expect(pages).toEqual([
      'https://mikeosoft.ai/',
      'https://mikeosoft.ai/tools/marquee/',
      'https://mikeosoft.ai/tools/downloadphotos/',
    ]);
    expect(listed).toEqual(pages);
  });
});
