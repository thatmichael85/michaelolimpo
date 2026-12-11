// "Download all", targeted failed-item retry, and single-photo download.
// Folder save via the File System Access API (Chrome/Edge) with resume; ZIP-per-month fallback elsewhere.
import JSZip from 'jszip';
import { childName, fileName, taggedPage, type Child, type Photo } from './api';
import { checkResponse, makePacer, withRetry } from './pacer';

export const FILE_GAP = 150; // ms between photo downloads (from their media CDN)
export const FILE_WORKERS = 4; // parallel photo downloads (~6-7/sec, ~15 min for 5000)

const fileSlot = makePacer(FILE_GAP); // one photo download starts every FILE_GAP

export type PermissionStateLike = 'granted' | 'denied' | 'prompt';

// Minimal File System Access API typings (not in lib.dom yet).
interface WritableLike {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
}
interface FileHandleLike {
  getFile(): Promise<File>;
  createWritable(): Promise<WritableLike>;
}
export interface DirHandleLike {
  getDirectoryHandle(name: string, opts?: { create?: boolean }): Promise<DirHandleLike>;
  getFileHandle(name: string, opts?: { create?: boolean }): Promise<FileHandleLike>;
  queryPermission?(desc: { mode: 'readwrite' }): Promise<PermissionStateLike>;
  requestPermission?(desc: { mode: 'readwrite' }): Promise<PermissionStateLike>;
}
type PickerWindow = Window & { showDirectoryPicker?: (o: { mode: 'readwrite' }) => Promise<DirHandleLike> };

export function hasFolderSave(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/** Upgrade legacy http:// media URLs when running on an https: page so fetch() is not blocked as Mixed Content. */
export function resolveMediaUrl(url: string): string {
  if (typeof window !== 'undefined' && window.location?.protocol === 'https:' && /^http:\/\//i.test(url)) {
    return url.replace(/^http:\/\//i, 'https://');
  }
  return url;
}

export function fmtEta(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '';
  sec = Math.round(sec);
  if (sec < 60) return `~${sec}s left`;
  return `~${Math.floor(sec / 60)} min left`;
}

export async function listAll(
  token: string,
  cid: number,
  onCount: (n: number, total?: number) => void,
): Promise<Photo[]> {
  const items: Photo[] = [];
  for (let p = 1; ; p++) {
    const d = await taggedPage(token, cid, p);
    items.push(...d.results);
    onCount(items.length, d.count);
    if (!d.next) break;
  }
  return items;
}

export async function fetchBlob(url: string): Promise<Blob> {
  const resolved = resolveMediaUrl(url);
  if (!/^https?:\/\//i.test(resolved)) {
    throw new Error('Invalid photo URL');
  }
  await fileSlot(); // reserve a start slot (paced FILE_GAP apart)
  return withRetry(async () => {
    const r = await fetch(resolved);
    checkResponse(r);
    return r.blob();
  });
}

export async function runPool<T>(tasks: T[], n: number, worker: (t: T) => Promise<void>): Promise<void> {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, tasks.length) }, async () => {
      while (i < tasks.length) {
        const t = tasks[i++];
        await worker(t);
      }
    }),
  );
}

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  // revoke on the next tick so Safari has started the download
  setTimeout(() => URL.revokeObjectURL(a.href), 0);
}

/** Download one photo at full resolution, using the same file name as "Download all". */
export async function downloadOne(item: Photo): Promise<void> {
  const resolved = resolveMediaUrl(item.url);
  if (!/^https?:\/\//i.test(resolved)) throw new Error('Invalid photo URL');
  const r = await fetch(resolved);
  if (!r.ok) throw new Error('http ' + r.status);
  saveBlob(await r.blob(), fileName(item, 0));
}

export interface DownloadProgress {
  /** null = indeterminate */
  value: number | null;
  max: number;
  status: string;
  range?: string;
}

export interface DownloadItem extends Photo {
  fname: string;
}

export interface FailedDownloadItem extends DownloadItem {
  error: string;
}

export interface RetryTarget {
  childName: string;
  /** Retained child subfolder handle (Chrome/Edge), or null in ZIP fallback mode. */
  dirHandle: DirHandleLike | null;
  failed: FailedDownloadItem[];
}

export interface DownloadResult {
  status: string;
  retry: RetryTarget | null;
}

export interface DownloadOptions {
  token: string;
  child: Child;
  onProgress: (p: DownloadProgress) => void;
}

export interface RetryOptions {
  target: RetryTarget;
  onProgress: (p: DownloadProgress) => void;
}

function formatDoneStatus(saved: number, skipped: number, failedCount: number): string {
  return (
    `Done — ${saved} saved${skipped ? `, ${skipped} already had` : ''}` +
    (failedCount ? `, ${failedCount} failed.` : '.')
  );
}

function describeError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return String(err || 'Download failed');
}

async function writePhotoToDir(dir: DirHandleLike, item: DownloadItem): Promise<void> {
  const blob = await fetchBlob(item.url);
  const w = await (await dir.getFileHandle(item.fname, { create: true })).createWritable();
  try {
    await w.write(blob);
    await w.close();
  } catch (err) {
    await w.abort?.().catch(() => {});
    throw err;
  }
}

async function pickChildFolder(childFolderName: string): Promise<DirHandleLike | null> {
  const picker = (window as PickerWindow).showDirectoryPicker;
  if (!picker) return null;
  try {
    return await (await picker.call(window, { mode: 'readwrite' })).getDirectoryHandle(childFolderName, {
      create: true,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null;
    throw e;
  }
}

async function ensureWritableDir(dir: DirHandleLike, childFolderName: string): Promise<DirHandleLike | null> {
  if (!dir.queryPermission) return dir;
  const current = await dir.queryPermission({ mode: 'readwrite' });
  if (current === 'granted') return dir;
  if (dir.requestPermission) {
    const requested = await dir.requestPermission({ mode: 'readwrite' });
    if (requested === 'granted') return dir;
  }
  return pickChildFolder(childFolderName);
}

async function saveItemsToFolder(
  dir: DirHandleLike,
  todo: DownloadItem[],
  skipped: number,
  countSuffix: string,
  report: (value: number | null, max: number, status: string) => void,
): Promise<{ saved: number; failed: FailedDownloadItem[] }> {
  let saved = 0;
  let done = 0;
  const errorByItem = new Map<DownloadItem, string>();
  report(0, todo.length, `0 / ${todo.length}${countSuffix}`);
  const start = Date.now();
  const tick = () => {
    done++;
    const elapsedSec = (Date.now() - start) / 1000;
    const rate = elapsedSec > 0 ? done / elapsedSec : 0; // files/sec actually achieved
    const eta = rate > 0 ? (todo.length - done) / rate : Infinity;
    report(
      done,
      todo.length,
      `${done} / ${todo.length}${countSuffix} — ${saved} saved${skipped ? `, ${skipped} already had` : ''}${errorByItem.size ? `, ${errorByItem.size} failed` : ''}` +
        (done < todo.length ? `  ·  ${fmtEta(eta)}` : ''),
    );
  };
  await runPool(todo, FILE_WORKERS, async (item) => {
    try {
      await writePhotoToDir(dir, item);
      saved++;
    } catch (err) {
      errorByItem.set(item, describeError(err));
    }
    tick();
  });
  return {
    saved,
    failed: todo
      .filter((it) => errorByItem.has(it))
      .map((it) => ({ ...it, error: errorByItem.get(it)! })),
  };
}

async function saveItemsAsMonthlyZips(
  name: string,
  items: DownloadItem[],
  zipSuffix: string,
  report: (value: number | null, max: number, status: string) => void,
): Promise<{ saved: number; failed: FailedDownloadItem[] }> {
  let saved = 0;
  let done = 0;
  const errorByItem = new Map<DownloadItem, string>();
  report(0, items.length, `0 / ${items.length}`);
  const start = Date.now();
  const tick = () => {
    done++;
    const elapsedSec = (Date.now() - start) / 1000;
    const rate = elapsedSec > 0 ? done / elapsedSec : 0;
    const eta = rate > 0 ? (items.length - done) / rate : Infinity;
    report(
      done,
      items.length,
      `${done} / ${items.length} — ${saved} added${errorByItem.size ? `, ${errorByItem.size} failed` : ''}` +
        (done < items.length ? `  ·  ${fmtEta(eta)}` : ''),
    );
  };
  const byMonth: Record<string, DownloadItem[]> = {};
  items.forEach((it) => {
    (byMonth[(it.date || 'undated').slice(0, 7)] ||= []).push(it);
  });
  for (const [month, list] of Object.entries(byMonth).sort()) {
    const zip = new JSZip();
    let monthSaved = 0;
    await runPool(list, FILE_WORKERS, async (item) => {
      try {
        const buf = await (await fetchBlob(item.url)).arrayBuffer();
        zip.file(item.fname, new Uint8Array(buf));
        saved++;
        monthSaved++;
      } catch (err) {
        errorByItem.set(item, describeError(err));
      }
      tick();
    });
    if (monthSaved > 0) {
      const bytes = await zip.generateAsync({ type: 'uint8array' });
      saveBlob(new Blob([bytes as BlobPart], { type: 'application/zip' }), `${name}_${month}${zipSuffix}.zip`);
    }
  }
  return {
    saved,
    failed: items
      .filter((it) => errorByItem.has(it))
      .map((it) => ({ ...it, error: errorByItem.get(it)! })),
  };
}

/** Returns the final download summary + retry target, or null if the user cancelled the folder picker. */
export async function downloadAll({ token, child, onProgress }: DownloadOptions): Promise<DownloadResult | null> {
  const name = childName(child);
  let dirHandle: DirHandleLike | null = null;
  if (hasFolderSave()) {
    dirHandle = await pickChildFolder(name);
    if (!dirHandle) return null;
  }

  let range: string | undefined;
  const report = (value: number | null, max: number, status: string) => onProgress({ value, max, status, range });
  report(null, 1, 'Finding photos…');

  const raw = await listAll(token, child.id, (n, total) => {
    report(null, 1, `Finding photos… ${n}${total ? ' / ' + total : ''}`);
  });
  const items: DownloadItem[] = raw.map((it, idx) => ({ ...it, fname: fileName(it, idx) }));
  const dates = items.map((i) => i.date).filter(Boolean).sort();
  if (dates.length) range = dates[0] + ' → ' + dates[dates.length - 1];

  if (dirHandle) {
    // RESUME: skip photos already saved (non-empty) so re-runs only fetch what's missing
    report(null, 1, 'Checking which photos you already have…');
    let skipped = 0;
    const todo: DownloadItem[] = [];
    for (const it of items) {
      let have = false;
      try {
        have = (await (await dirHandle.getFileHandle(it.fname)).getFile()).size > 0;
      } catch {
        /* not on disk yet */
      }
      if (have) skipped++;
      else todo.push(it);
    }
    if (!todo.length) {
      return {
        status: `Nothing to download — you already have all ${items.length} photos.`,
        retry: null,
      };
    }
    const { saved, failed } = await saveItemsToFolder(dirHandle, todo, skipped, ' new', report);
    return {
      status: formatDoneStatus(saved, skipped, failed.length),
      retry: failed.length ? { childName: name, dirHandle, failed } : null,
    };
  }

  // ZIP-per-month fallback (can't resume across full runs, but supports targeted failed-photo retry)
  const { saved, failed } = await saveItemsAsMonthlyZips(name, items, '', report);
  return {
    status: formatDoneStatus(saved, 0, failed.length),
    retry: failed.length ? { childName: name, dirHandle: null, failed } : null,
  };
}

/** Retries only the failed items from a previous run. Returns null if folder/permission prompt was cancelled. */
export async function retryFailed({ target, onProgress }: RetryOptions): Promise<DownloadResult | null> {
  if (!target.failed.length) {
    return { status: formatDoneStatus(0, 0, 0), retry: null };
  }
  const report = (value: number | null, max: number, status: string) => onProgress({ value, max, status });

  if (target.dirHandle) {
    const dir = await ensureWritableDir(target.dirHandle, target.childName);
    if (!dir) return null;
    const { saved, failed } = await saveItemsToFolder(dir, target.failed, 0, '', report);
    return {
      status: formatDoneStatus(saved, 0, failed.length),
      retry: failed.length ? { childName: target.childName, dirHandle: dir, failed } : null,
    };
  }

  const { saved, failed } = await saveItemsAsMonthlyZips(target.childName, target.failed, '_retry', report);
  return {
    status: formatDoneStatus(saved, 0, failed.length),
    retry: failed.length ? { childName: target.childName, dirHandle: null, failed } : null,
  };
}
