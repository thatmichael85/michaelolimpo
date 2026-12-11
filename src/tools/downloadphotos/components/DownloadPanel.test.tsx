import JSZip from 'jszip';
import panelSrc from './DownloadPanel.tsx?raw';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Theme } from '@astryxdesign/core/theme';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { neutralTheme } from '../../../design-system/theme';
import type { Child } from '../api';
import { downloadOne, type DirHandleLike } from '../download';
import { DownloadPanel } from './DownloadPanel';
import { PhotoApp } from './PhotoApp';

// Remove artificial pacing/backoff waits so multi-try retries execute deterministically in milliseconds.
vi.mock('../pacer', async (original) => {
  const mod = await original<typeof import('../pacer')>();
  return {
    ...mod,
    sleep: async () => {},
    makePacer: () => async () => {},
    withRetry: async <T,>(fn: () => Promise<T>) => fn(),
  };
});

interface MemoryDir {
  files: Map<string, Blob>;
  subdirs: Map<string, MemoryDir>;
  handle: DirHandleLike & {
    queryPermission?: (d: { mode: 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
    requestPermission?: (d: { mode: 'readwrite' }) => Promise<'granted' | 'denied' | 'prompt'>;
  };
}

function createMemoryDir(initialFiles: Record<string, string> = {}): MemoryDir {
  const files = new Map<string, Blob>(
    Object.entries(initialFiles).map(([name, content]) => [name, new Blob([content])]),
  );
  const subdirs = new Map<string, MemoryDir>();

  const handle: MemoryDir['handle'] = {
    async getDirectoryHandle(name: string, opts?: { create?: boolean }) {
      let sub = subdirs.get(name);
      if (!sub) {
        if (!opts?.create) throw new DOMException('Not found', 'NotFoundError');
        sub = createMemoryDir();
        subdirs.set(name, sub);
      }
      return sub.handle;
    },
    async getFileHandle(name: string, opts?: { create?: boolean }) {
      if (!files.has(name) && !opts?.create) {
        throw new DOMException('Not found', 'NotFoundError');
      }
      return {
        async getFile() {
          const blob = files.get(name);
          if (!blob) throw new DOMException('Not found', 'NotFoundError');
          return new File([blob], name);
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

  return { files, subdirs, handle };
}

const CHILD_ALICE: Child = { id: 101, fullname: 'Alice' };
const CHILD_BOB: Child = { id: 202, fullname: 'Bob' };

function renderPanel(child: Child = CHILD_ALICE) {
  return render(
    <Theme theme={neutralTheme} mode="light">
      <DownloadPanel token="jwt-token" child={child} count="6 photos" />
    </Theme>,
  );
}

type PickerWindow = Window & {
  showDirectoryPicker?: (o: { mode: 'readwrite' }) => Promise<DirHandleLike>;
};

describe('DownloadPanel retry failed downloads (spec 003)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete (window as PickerWindow).showDirectoryPicker;
  });

  afterEach(() => {
    delete (window as PickerWindow).showDirectoryPicker;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('003-R1, 003-R2, 003-R3: shows "Retry these failed ones" after a partial failure and retries only failed photos into the same folder without re-listing', async () => {
    const rootDir = createMemoryDir();
    // Pre-populate 3 already-downloaded photos in Alice's subfolder.
    const aliceDir = createMemoryDir({
      '2025-03-01_1.jpg': 'existing-1',
      '2025-03-02_2.jpg': 'existing-2',
      '2025-03-03_3.jpg': 'existing-3',
    });
    rootDir.subdirs.set('Alice', aliceDir);

    const picker = vi.fn(async () => rootDir.handle);
    (window as PickerWindow).showDirectoryPicker = picker;

    let failUndated = true;
    let listingCalls = 0;
    const fetchedPhotos: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/api/portfoliov3/student_photos/by_month/')) {
          listingCalls++;
          return Response.json({
            data: {
              count: 6,
              next: null,
              results: [
                { id: 1, upload_date: '2025-03-01', full_url: 'https://cdn.example.test/1.jpg' },
                { id: 2, upload_date: '2025-03-02', full_url: 'https://cdn.example.test/2.jpg' },
                { id: 3, upload_date: '2025-03-03', full_url: 'https://cdn.example.test/3.jpg' },
                { id: 4, upload_date: '2025-03-04', full_url: 'https://cdn.example.test/4.jpg' },
                { id: 5, upload_date: '2025-03-05', full_url: 'https://cdn.example.test/5.jpg' },
                // id omitted -> undated_n5.jpg; must keep the exact index-based filename on retry!
                { upload_date: '', full_url: 'https://cdn.example.test/missing-id' },
              ],
            },
          });
        }
        fetchedPhotos.push(url);
        if (url === 'https://cdn.example.test/missing-id' && failUndated) {
          return new Response('Not Found', { status: 404 });
        }
        return new Response(`bytes:${url}`, { status: 200 });
      }),
    );

    renderPanel();

    // Initially, no retry button is present (002-R2).
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    const retryBtn = await screen.findByRole('button', { name: 'Retry these failed ones' });
    expect(retryBtn).toHaveClass('cf-retry');
    expect(screen.getByText('Done — 2 saved, 3 already had, 1 failed.')).toBeInTheDocument();
    expect(screen.queryByText(/click Download again/i)).not.toBeInTheDocument();
    expect(picker).toHaveBeenCalledTimes(1);
    expect(listingCalls).toBe(1);
    expect(aliceDir.files.has('undated_n5.jpg')).toBe(false);

    // Clear photo fetch tracking and allow the previously failing photo to succeed.
    fetchedPhotos.length = 0;
    failUndated = false;

    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(screen.getByText('Done — 1 saved.')).toBeInTheDocument();
    });

    // Button disappears once 0 photos remain failed (002-R2).
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();
    // Did NOT re-open folder picker or re-list pages from the API (002-R3).
    expect(picker).toHaveBeenCalledTimes(1);
    expect(listingCalls).toBe(1);
    // Fetched ONLY the 1 failed photo, preserving its exact original index-based filename.
    expect(fetchedPhotos).toEqual(['https://cdn.example.test/missing-id']);
    expect(await aliceDir.files.get('undated_n5.jpg')?.text()).toBe(
      'bytes:https://cdn.example.test/missing-id',
    );
  });

  it('003-R2: does not render "Retry these failed ones" when all photos succeed', async () => {
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 1,
              next: null,
              results: [{ id: 10, upload_date: '2025-04-01', full_url: 'https://cdn.example.test/10.jpg' }],
            },
          });
        }
        return new Response('ok', { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await waitFor(() => {
      expect(screen.getByText('Done — 1 saved.')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();
  });

  it('003-R5: disables both buttons and scopes progress to the failed count while retrying', async () => {
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);

    let releaseRetry: ((r: Response) => void) | null = null;
    let attempt = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 2,
              next: null,
              results: [
                { id: 1, upload_date: '2025-04-01', full_url: 'https://cdn.example.test/ok.jpg' },
                { id: 2, upload_date: '2025-04-02', full_url: 'https://cdn.example.test/flaky.jpg' },
              ],
            },
          });
        }
        if (url.endsWith('/flaky.jpg')) {
          attempt++;
          if (attempt === 1) return new Response('Not Found', { status: 404 });
          return new Promise<Response>((res) => {
            releaseRetry = res;
          });
        }
        return new Response('ok', { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    const retryBtn = await screen.findByRole('button', { name: 'Retry these failed ones' });
    const downloadBtn = screen.getByRole('button', { name: 'Download all photos…' });

    fireEvent.click(retryBtn);

    await waitFor(() => {
      expect(downloadBtn).toBeDisabled();
      expect(retryBtn).toBeDisabled();
      const bar = screen.getByRole('progressbar');
      expect(bar).toHaveAttribute('aria-valuemax', '1');
    });

    releaseRetry!(new Response('recovered', { status: 200 }));

    await waitFor(() => {
      expect(screen.getByText('Done — 1 saved.')).toBeInTheDocument();
    });
    expect(downloadBtn).not.toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();
  });

  it('003-R6: narrows the failed queue across partial retries and preserves it when folder picking is cancelled', async () => {
    const rootDir = createMemoryDir();
    let cancelNextPicker = false;
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => {
      if (cancelNextPicker) {
        const err = new Error('User cancelled');
        err.name = 'AbortError';
        throw err;
      }
      return rootDir.handle;
    });

    const failing = new Set(['https://cdn.example.test/f1.jpg', 'https://cdn.example.test/f2.jpg', 'https://cdn.example.test/f3.jpg']);
    const calls: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 3,
              next: null,
              results: [
                { id: 1, upload_date: '2025-05-01', full_url: 'https://cdn.example.test/f1.jpg' },
                { id: 2, upload_date: '2025-05-02', full_url: 'https://cdn.example.test/f2.jpg' },
                { id: 3, upload_date: '2025-05-03', full_url: 'https://cdn.example.test/f3.jpg' },
              ],
            },
          });
        }
        calls.push(url);
        if (failing.has(url)) return new Response('Gone', { status: 404 });
        return new Response('saved', { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 0 saved, 3 failed.');
    expect(screen.getByRole('button', { name: 'Retry these failed ones' })).toBeInTheDocument();

    // Retry 1: f1 and f2 recover, f3 still fails.
    failing.delete('https://cdn.example.test/f1.jpg');
    failing.delete('https://cdn.example.test/f2.jpg');
    calls.length = 0;

    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));
    await screen.findByText('Done — 2 saved, 1 failed.');
    expect(calls.sort()).toEqual([
      'https://cdn.example.test/f1.jpg',
      'https://cdn.example.test/f2.jpg',
      'https://cdn.example.test/f3.jpg',
    ]);

    // Accidentally click "Download all photos…" and cancel the picker: failed state & status stay intact!
    cancelNextPicker = true;
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Download all photos…' })).not.toBeDisabled();
    });
    expect(screen.getByText('Done — 2 saved, 1 failed.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry these failed ones' })).toBeInTheDocument();

    // Retry 2: ONLY f3 should be retried now.
    failing.delete('https://cdn.example.test/f3.jpg');
    calls.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));

    await screen.findByText('Done — 1 saved.');
    expect(calls).toEqual(['https://cdn.example.test/f3.jpg']);
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();
  });

  it('003-R3, 003-R6: re-requests folder permission on retry if queryPermission is prompt, preserving queue if denied', async () => {
    const rootDir = createMemoryDir();
    const aliceDir = createMemoryDir();
    let permState: 'granted' | 'prompt' | 'denied' = 'prompt';
    let nextRequestResult: 'granted' | 'denied' = 'denied';

    aliceDir.handle.queryPermission = vi.fn(async () => permState);
    aliceDir.handle.requestPermission = vi.fn(async () => {
      permState = nextRequestResult;
      return nextRequestResult;
    });
    rootDir.subdirs.set('Alice', aliceDir);

    let abortFallbackPicker = true;
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => {
      if (abortFallbackPicker) {
        const err = new Error('Cancelled');
        err.name = 'AbortError';
        throw err;
      }
      return rootDir.handle;
    });
    // Allow first picker call for initial downloadAll
    abortFallbackPicker = false;

    let shouldFail = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 1,
              next: null,
              results: [{ id: 9, upload_date: '2025-06-01', full_url: 'https://cdn.example.test/9.jpg' }],
            },
          });
        }
        if (shouldFail) return new Response('Fail', { status: 404 });
        return new Response('photo-9', { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));
    await screen.findByText('Done — 0 saved, 1 failed.');

    // Now simulate permission revoked/prompt -> user denies prompt & aborts fallback picker.
    abortFallbackPicker = true;
    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Retry these failed ones' })).not.toBeDisabled();
    });
    expect(aliceDir.handle.requestPermission).toHaveBeenCalledWith({ mode: 'readwrite' });
    // Queue & status preserved!
    expect(screen.getByText('Done — 0 saved, 1 failed.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry these failed ones' })).toBeInTheDocument();

    // User retries again and grants permission on the existing handle.
    permState = 'prompt';
    nextRequestResult = 'granted';
    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));

    await screen.findByText('Done — 1 saved.');
    expect(await aliceDir.files.get('2025-06-01_9.jpg')?.text()).toBe('photo-9');
  });

  it('003-R4: in ZIP fallback mode, retries only failed photos into <child>_<month>_retry.zip and skips empty ZIPs', async () => {
    // No showDirectoryPicker -> ZIP-per-month fallback mode.
    const savedDownloads: Array<{ name: string; blob: Blob }> = [];
    const blobByUrl = new Map<string, Blob>();
    let seq = 0;

    vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      const u = `blob:test/${++seq}`;
      blobByUrl.set(u, obj as Blob);
      return u;
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      const blob = blobByUrl.get(this.href);
      if (blob) savedDownloads.push({ name: this.download, blob });
    });

    let failMarch = true;
    const fetched: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 2,
              next: null,
              results: [
                { id: 1, upload_date: '2025-01-10', full_url: 'https://cdn.example.test/jan.jpg' },
                { id: 2, upload_date: '2025-03-15', full_url: 'https://cdn.example.test/mar.jpg' },
              ],
            },
          });
        }
        fetched.push(url);
        if (url.endsWith('/mar.jpg') && failMarch) {
          return new Response('Fail', { status: 404 });
        }
        return new Response(`zip-content:${url}`, { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 1 saved, 1 failed.');
    expect(screen.getByRole('button', { name: 'Retry these failed ones' })).toBeInTheDocument();
    // Only January succeeded -> no empty March zip was emitted!
    expect(savedDownloads.map((d) => d.name)).toEqual(['Alice_2025-01.zip']);

    // Retry while March still fails -> still no empty retry zip emitted!
    savedDownloads.length = 0;
    fetched.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));

    await screen.findByText('Done — 0 saved, 1 failed.');
    expect(fetched).toEqual(['https://cdn.example.test/mar.jpg']);
    expect(savedDownloads).toEqual([]);
    expect(screen.getByRole('button', { name: 'Retry these failed ones' })).toBeInTheDocument();

    // Retry when March recovers -> emits Alice_2025-03_retry.zip with the recovered photo, without re-fetching Jan.
    failMarch = false;
    fetched.length = 0;
    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));

    await screen.findByText('Done — 1 saved.');
    expect(fetched).toEqual(['https://cdn.example.test/mar.jpg']);
    expect(savedDownloads.map((d) => d.name)).toEqual(['Alice_2025-03_retry.zip']);

    const zip = await JSZip.loadAsync(new Uint8Array(await savedDownloads[0].blob.arrayBuffer()));
    expect(Object.keys(zip.files)).toEqual(['2025-03-15_2.jpg']);
    expect(await zip.files['2025-03-15_2.jpg'].async('string')).toBe(
      'zip-content:https://cdn.example.test/mar.jpg',
    );
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();
  });

  it('003-R7 & PhotoApp E2E: scopes retry state per child tab and enforces WCAG AAA contrast tokens without hardcoded component colors', async () => {
    // 1. Audit CSS tokens for WCAG AAA contrast (>= 7:1) in both light and dark themes, and component for 0 hex colors.
    expect(panelSrc).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);

    const fsModuleName = 'node:' + 'fs';
    const { readFileSync } = (await import(/* @vite-ignore */ fsModuleName)) as {
      readFileSync: (path: string, encoding: 'utf8') => string;
    };
    const baseCss = readFileSync('src/tools/downloadphotos/base.css', 'utf8');
    const darkIdx = baseCss.indexOf(":root[data-theme='dark']");
    expect(darkIdx).toBeGreaterThan(0);
    const lightBlock = baseCss.slice(0, darkIdx);
    const darkBlock = baseCss.slice(darkIdx);

    const token = (block: string, name: string): string => {
      const m = block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{3,6})`));
      expect(m, `expected ${name} hex token`).not.toBeNull();
      return m![1];
    };
    const luminance = (hex: string): number => {
      const raw = hex.slice(1);
      const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
      const [r, g, b] = [0, 2, 4].map((i) => {
        const s = parseInt(full.slice(i, i + 2), 16) / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string): number => {
      const [l1, l2] = [luminance(a), luminance(b)];
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    for (const [label, block] of [
      ['light', lightBlock],
      ['dark', darkBlock],
    ] as const) {
      const bg = token(block, '--retry-bg');
      const hover = token(block, '--retry-hover');
      const text = token(block, '--retry-text');
      token(block, '--retry-border');
      expect(contrast(bg, text), `${label} --retry-bg vs --retry-text AAA`).toBeGreaterThanOrEqual(7);
      expect(contrast(hover, text), `${label} --retry-hover vs --retry-text AAA`).toBeGreaterThanOrEqual(7);
    }

    // 2. Full PhotoApp child-tab switch isolates Alice's failed retry state from Bob's tab.
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 1,
              next: null,
              results: [{ id: 77, upload_date: '2025-07-01', full_url: 'https://cdn.example.test/77.jpg' }],
            },
          });
        }
        return new Response('Fail', { status: 404 });
      }),
    );

    render(
      <Theme theme={neutralTheme} mode="light">
        <PhotoApp token="jwt-token" childList={[CHILD_ALICE, CHILD_BOB]} onSignOut={vi.fn()} />
      </Theme>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));
    await screen.findByRole('button', { name: 'Retry these failed ones' });

    fireEvent.click(screen.getByRole('button', { name: 'Bob' }));
    expect(screen.queryByRole('button', { name: 'Retry these failed ones' })).not.toBeInTheDocument();
  });

  it('003-R8: shows failed photo filename, error reason, and safe Open photo / Thumbnail links, collapsing >5 failures', async () => {
    const rootDir = createMemoryDir();
    const aliceDir = createMemoryDir({ '2025-01-01_1.jpg': 'already-saved' });
    rootDir.subdirs.set('Alice', aliceDir);
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);

    let failStubborn = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 3,
              next: null,
              results: [
                { id: 1, upload_date: '2025-01-01', full_url: 'https://cdn.example.test/1.jpg' },
                {
                  id: 991,
                  upload_date: '2023-08-15',
                  full_url: 'https://cdn.example.test/broken.jpg',
                  thumb_url: 'https://cdn.example.test/broken-thumb.jpg',
                },
                {
                  id: 992,
                  upload_date: '2023-08-16',
                  full_url: 'javascript:alert(1)',
                  thumb_url: 'javascript:alert(1)',
                },
              ],
            },
          });
        }
        if (url === 'https://cdn.example.test/broken.jpg' && failStubborn) {
          return new Response('Missing on S3', { status: 404 });
        }
        if (url.startsWith('javascript:')) {
          throw new TypeError('Failed to fetch');
        }
        return new Response('ok-bytes', { status: 200 });
      }),
    );

    const { unmount } = renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 0 saved, 1 already had, 2 failed.');
    // Shows each failed photo's filename and exact failure reason
    expect(screen.getByText('2023-08-15_991.jpg')).toBeInTheDocument();
    expect(screen.getByText(/http 404/i)).toBeInTheDocument();
    expect(screen.getByText('2023-08-16_992.jpg')).toBeInTheDocument();
    expect(screen.getByText(/Invalid photo URL/i)).toBeInTheDocument();

    // Renders safe external Open photo + Thumbnail links for https:// URL, never for javascript: URL
    const openLinks = screen.getAllByRole('link', { name: /Open photo/i });
    expect(openLinks).toHaveLength(1);
    expect(openLinks[0]).toHaveAttribute('href', 'https://cdn.example.test/broken.jpg');
    expect(openLinks[0]).toHaveAttribute('target', '_blank');
    expect(openLinks[0]).toHaveAttribute('rel', 'noopener noreferrer');

    const thumbLink = screen.getByRole('link', { name: /Thumbnail/i });
    expect(thumbLink).toHaveAttribute('href', 'https://cdn.example.test/broken-thumb.jpg');

    // When 991 recovers on retry, only 992 remains in the diagnostics list
    failStubborn = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry these failed ones' }));
    await screen.findByText('Done — 1 saved, 1 failed.');
    expect(screen.queryByText('2023-08-15_991.jpg')).not.toBeInTheDocument();
    expect(screen.getByText('2023-08-16_992.jpg')).toBeInTheDocument();
    unmount();

    // >5 failures render collapsed inside <details> so large offline runs do not flood the panel
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 6,
              next: null,
              results: Array.from({ length: 6 }, (_, i) => ({
                id: i + 1,
                upload_date: '2024-01-01',
                full_url: `https://cdn.example.test/fail-${i + 1}.jpg`,
              })),
            },
          });
        }
        return new Response('Server error', { status: 404 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));
    const summary = await screen.findByText('Show 6 failed photos');
    expect(summary.closest('details')).not.toHaveAttribute('open');
  });

  it('003-R9: upgrades http:// photo URLs to https:// on https: pages and saves sanitized filenames', async () => {
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);
    vi.stubGlobal('location', { ...window.location, protocol: 'https:' });

    const requestedUrls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 1,
              next: null,
              results: [
                {
                  id: 'legacy:1',
                  upload_date: '2021/05/04',
                  full_url: 'http://cdn.example.test/legacy.jpg',
                },
              ],
            },
          });
        }
        requestedUrls.push(url);
        if (url.startsWith('http://')) {
          throw new TypeError('Mixed Content blocked');
        }
        return new Response('upgraded-https-photo', { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 1 saved.');
    expect(requestedUrls).toEqual(['https://cdn.example.test/legacy.jpg']);
    const aliceDir = rootDir.subdirs.get('Alice')!;
    expect(await aliceDir.files.get('2021_05_04_legacy_1.jpg')?.text()).toBe('upgraded-https-photo');
  });

  it('005-R1: passes cache: "no-store" in bulk downloads, retries, and downloadOne to bypass poisoned non-CORS <img> cache', async () => {
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test/one');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    const seenCacheModes: Array<RequestCache | undefined> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 1,
              next: null,
              results: [
                {
                  id: 4201,
                  upload_date: '2026-11-27',
                  full_url: 'https://cdn.example.test/page1.png',
                  thumb_url: 'https://cdn.example.test/page1.png',
                },
              ],
            },
          });
        }
        seenCacheModes.push(init?.cache);
        // Simulate poisoned browser cache when cache !== 'no-store'
        if (init?.cache !== 'no-store') {
          throw new TypeError('Failed to fetch');
        }
        return new Response('png-bytes', { status: 200 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 1 saved.');
    expect(seenCacheModes).toEqual(['no-store']);

    await downloadOne({
      id: 4201,
      date: '2026-11-27',
      url: 'https://cdn.example.test/page1.png',
      thumb: 'https://cdn.example.test/page1.png',
    });
    expect(seenCacheModes).toEqual(['no-store', 'no-store']);
  });

  it('005-R2: falls back to secondary full-res photo_url/url when full_url fails, without using thumb_url', async () => {
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);

    const attempted: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 1,
              next: null,
              results: [
                {
                  id: 55,
                  upload_date: '2026-11-20',
                  full_url: 'https://cdn.example.test/dead-full.png',
                  photo_url: 'https://cdn.example.test/working-photo.png',
                  thumb_url: 'https://cdn.example.test/tiny-thumb.jpg',
                },
              ],
            },
          });
        }
        attempted.push(url);
        if (url.endsWith('/dead-full.png')) return new Response('Missing', { status: 404 });
        if (url.endsWith('/working-photo.png')) return new Response('full-res-from-photo-url', { status: 200 });
        return new Response('unexpected', { status: 500 });
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 1 saved.');
    expect(attempted).toEqual([
      'https://cdn.example.test/dead-full.png',
      'https://cdn.example.test/working-photo.png',
    ]);
    const aliceDir = rootDir.subdirs.get('Alice')!;
    expect(await aliceDir.files.get('2026-11-20_55.png')?.text()).toBe('full-res-from-photo-url');
  });

  it('005-R3: explains HTTP status codes and distinguishes CORS-blocked live images from unreachable URLs via Image probe', async () => {
    const rootDir = createMemoryDir();
    (window as PickerWindow).showDirectoryPicker = vi.fn(async () => rootDir.handle);

    // Stub global Image so cors-live.png fires onload while dead-net.png fires onerror.
    class FakeImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      naturalWidth = 0;
      naturalHeight = 0;
      set src(value: string) {
        queueMicrotask(() => {
          if (value.includes('cors-live.png')) {
            this.naturalWidth = 1080;
            this.naturalHeight = 1920;
            this.onload?.();
          } else {
            this.onerror?.();
          }
        });
      }
    }
    vi.stubGlobal('Image', FakeImage);

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/by_month/')) {
          return Response.json({
            data: {
              count: 3,
              next: null,
              results: [
                { id: 1, upload_date: '2026-11-01', full_url: 'https://cdn.example.test/missing-404.jpg' },
                { id: 2, upload_date: '2026-11-02', full_url: 'https://cdn.example.test/cors-live.png' },
                { id: 3, upload_date: '2026-11-03', full_url: 'https://cdn.example.test/dead-net.png' },
              ],
            },
          });
        }
        if (url.includes('missing-404.jpg')) return new Response('Not Found', { status: 404 });
        throw new TypeError('Failed to fetch');
      }),
    );

    renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Download all photos…' }));

    await screen.findByText('Done — 0 saved, 3 failed.');
    expect(screen.getByText(/HTTP 404 \(file not found on ChildFirst\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Blocked by ChildFirst CORS — photo exists; click Open photo ↗ and Save Image As/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Unreachable or missing on ChildFirst — click Open photo ↗ to check/i),
    ).toBeInTheDocument();
  });
});
