// Build-time prerender of the homepage (008-R5, 008-D2). Bundled by `vite build --ssr` into dist-ssr/
// and run by scripts/prerender.mjs; never shipped to the browser.
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';

/** The empty root in index.html that the rendered markup goes into. */
export const ROOT_MARKER = '<div id="root"></div>';

/** The homepage as HTML. Must match the client's first render, the same tree as src/main.tsx. */
export function render(): string {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

/** `template` (the built index.html) with the rendered homepage inside its root. Throws if the root isn't there exactly once. */
export function prerender(template: string): string {
  const parts = template.split(ROOT_MARKER);
  if (parts.length !== 2) {
    throw new Error(`prerender: expected exactly one empty ${ROOT_MARKER} in index.html, found ${parts.length - 1}`);
  }
  return `${parts[0]}<div id="root">${render()}</div>${parts[1]}`;
}
