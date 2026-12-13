import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { StrictMode } from 'react';
import App from './App';
import { render as renderApp, prerender, ROOT_MARKER } from './entry-server';

// 008-R5..R7: the homepage is rendered to HTML at build time and hydrated in the browser.

let root: Root | undefined;
let container: HTMLElement | undefined;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
});

const setOsDark = (dark: boolean) => {
  window.matchMedia = ((q: string) => ({
    matches: dark && q.includes('dark'),
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
};

describe('prerendered homepage (008)', () => {
  it('008-R5: the HTML holds the name, headline, bio, LinkedIn link and tools list', () => {
    const html = renderApp();
    expect(html).toContain('<h1');
    expect(html).toContain('Michael Angelo S Olimpo');
    expect(html).toContain('AI Guide &amp; Systems Builder');
    expect(html).toContain('linkedin.com/in/michael-angelo-s-olimpo');
    expect(html).toContain('Marquee');
  });

  it('008-R7: the HTML does not depend on the visitor (no banner source, empty footer, neutral toggle)', () => {
    localStorage.setItem('theme', 'dark');
    const html = renderApp();
    expect(html).not.toMatch(/banner(-dark)?\.webp/);
    expect(html).toMatch(/<footer[^>]*><\/footer>/);
    expect(html).toContain('Current theme: System (light)');
    localStorage.clear();
    expect(renderApp()).toBe(html);
  });

  it('008-R5: prerender() puts the markup inside the empty root', () => {
    const template = `<html><body>${ROOT_MARKER}<script type="module" src="/a.js"></script></body></html>`;
    const out = prerender(template);
    expect(out).toContain('<div id="root"><');
    expect(out).toContain('Michael Angelo S Olimpo');
    expect(out).not.toContain(ROOT_MARKER);
    expect(out).toContain('<script type="module" src="/a.js"></script>');
  });

  it('008-R5: prerender() fails loudly when the root is missing or not empty', () => {
    expect(() => prerender('<html><body><div id="app"></div></body></html>')).toThrow(/root/);
    expect(() => prerender(`<html><body>${ROOT_MARKER}${ROOT_MARKER}</body></html>`)).toThrow(/root/);
  });

  for (const [label, setup, theme] of [
    ['a stored dark theme', () => { setOsDark(false); localStorage.setItem('theme', 'dark'); }, 'dark'],
    ['an OS dark theme', () => setOsDark(true), 'dark'],
    ['the light theme', () => setOsDark(false), 'light'],
  ] as const) {
    it(`008-R6, 008-R7: hydrates without errors with ${label}, then shows that theme`, async () => {
      setOsDark(false);
      const html = renderApp();
      setup();
      container = document.createElement('div');
      container.id = 'root';
      container.innerHTML = html;
      document.body.appendChild(container);

      const errors = vi.fn();
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      await act(async () => {
        root = hydrateRoot(
          container!,
          <StrictMode>
            <App />
          </StrictMode>,
          { onRecoverableError: errors },
        );
      });

      expect(errors).not.toHaveBeenCalled();
      expect(consoleError.mock.calls.filter((c) => /hydrat/i.test(String(c[0])))).toEqual([]);
      consoleError.mockRestore();

      const current = theme === 'dark' ? '/assets/banner-dark.webp' : '/assets/banner.webp';
      const other = theme === 'dark' ? '/assets/banner.webp' : '/assets/banner-dark.webp';
      const srcs = [...container.querySelectorAll('img.banner-img')].map((i) => i.getAttribute('src'));
      expect(srcs).toContain(current);
      expect(srcs).not.toContain(other);
      expect(container.querySelector('footer')?.textContent).toMatch(/^© \d{4} /);
      expect(document.documentElement.getAttribute('data-theme')).toBe(theme);
    });
  }
});
