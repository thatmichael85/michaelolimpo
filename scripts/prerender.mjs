// Writes the prerendered homepage into dist/index.html (008-R5). Runs after both builds in `npm run build`.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const page = resolve(root, 'dist/index.html');
const ssrDir = resolve(root, 'dist-ssr');

const { prerender } = await import(pathToFileURL(resolve(ssrDir, 'entry-server.js')).href);
writeFileSync(page, prerender(readFileSync(page, 'utf8')));
rmSync(ssrDir, { recursive: true, force: true });
console.log('prerender: wrote the homepage into dist/index.html');
