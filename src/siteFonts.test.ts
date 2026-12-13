import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import homeHtml from '../index.html?raw';
import viteConfig from '../vite.config.ts?raw';

// 008-R3, 008-R4: the homepage fonts come from the site itself, not Google; 008-R8: theme set before paint.

// Read from disk: Vitest doesn't process CSS, so a ?raw import of it comes back empty.
const indexCss = readFileSync(resolve(__dirname, 'index.css'), 'utf8');

const NEEDED: Record<string, { family: string; weights: number[]; subsets: string[] }> = {
  'plus-jakarta-sans': { family: 'Plus Jakarta Sans', weights: [400, 500, 700, 800], subsets: ['latin', 'latin-ext'] },
  'jetbrains-mono': { family: 'JetBrains Mono', weights: [500, 600], subsets: ['latin', 'latin-ext'] },
  gaegu: { family: 'Gaegu', weights: [700], subsets: ['latin'] },
};

const fontImports = [...indexCss.matchAll(/@import '@fontsource\/([^/]+)\/([^']+)\.css';/g)].map((m) => ({
  pkg: m[1],
  file: m[2],
}));

describe('site fonts (008)', () => {
  it('008-R3: the homepage loads nothing from Google Fonts', () => {
    expect(homeHtml).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  });

  it('008-R3: every family and weight the site uses is imported from @fontsource', () => {
    for (const [pkg, { weights, subsets }] of Object.entries(NEEDED)) {
      for (const weight of weights) {
        for (const subset of subsets) {
          expect(fontImports, `${pkg} ${subset} ${weight}`).toContainEqual({ pkg, file: `${subset}-${weight}` });
          expect(existsSync(resolve(__dirname, '../node_modules/@fontsource', pkg, `${subset}-${weight}.css`))).toBe(true);
        }
      }
    }
  });

  it('008-R3: no extra weights or subsets are imported for the site families', () => {
    const extra = fontImports.filter(({ pkg, file }) => {
      const need = NEEDED[pkg];
      if (!need) return true;
      return !need.subsets.some((s) => need.weights.some((w) => file === `${s}-${w}`));
    });
    expect(extra).toEqual([]);
  });

  it('008-R4: the Marquee service worker does not precache the homepage fonts', () => {
    for (const pkg of Object.keys(NEEDED)) {
      expect(viteConfig).toContain(`'assets/${pkg}-*'`);
    }
  });
});

describe('theme before first paint (008-R8)', () => {
  const headScript = homeHtml.match(/<script>([\s\S]*?data-theme[\s\S]*?)<\/script>/)?.[1];
  const run = () => new Function(headScript!)();
  const setOsDark = (dark: boolean) => {
    window.matchMedia = ((q: string) => ({ matches: dark && q.includes('dark') })) as unknown as typeof window.matchMedia;
  };

  afterEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('is an inline script in <head>, before the body', () => {
    expect(headScript).toBeDefined();
    expect(homeHtml.indexOf(headScript!)).toBeLessThan(homeHtml.indexOf('</head>'));
  });

  it('uses the stored theme', () => {
    setOsDark(false);
    localStorage.setItem('theme', 'dark');
    run();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('follows the OS when nothing is stored', () => {
    setOsDark(true);
    run();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    setOsDark(false);
    run();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
