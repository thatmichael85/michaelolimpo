---
id: "003"
title: "Retry failed photo downloads"
description: "When bulk photo export finishes with failures, DownloadPanel shows a Retry these failed ones button, per-photo failure details, and retries only failed photos"
status: active
date: 2026-12-11
supersedes: []
scope: ["src/tools/downloadphotos/", "e2e/"]
---

# 003: Retry failed photo downloads

## Part 1: Summary (for humans)

**What and why.** During a large ChildFirst photo export (for example, 4,782 photos already saved and 1 persistent failure), the tool previously threw away both the failed photo list and the selected folder handle, swallowed the error reason, and told the parent to click "Download all photos…" again—re-opening the folder picker and re-listing all 4,783 photos (~2.5 minutes of API pagination) only to hit `1 failed` again with no clue which photo failed or why. Now, whenever any photo fails, `DownloadPanel` shows a distinct **Retry these failed ones** button that immediately retries only the failed photos, lists the failed photo filenames with their error reasons and a direct **Open photo ↗** link, and avoids preventable `http://` mixed-content and filename errors.

**What you get.**
- A visually distinct **Retry these failed ones** button in `DownloadPanel` whenever one or more photos fail during bulk download.
- Instant in-place retry in folder-save mode (Chrome/Edge): writes directly into the already-chosen child folder without re-listing the whole library or re-checking thousands of existing files.
- Targeted retry in ZIP fallback mode (Safari/Firefox): retries only the failed photos and downloads `<child>_<YYYY-MM>_retry.zip` archives for months where retried photos succeed.
- Per-photo failure diagnostics: shows each failed photo's filename, failure reason (such as `http 404` or `Failed to fetch`), and a safe **Open photo ↗** link (plus **Thumbnail ↗** if distinct) so a parent can inspect a dead CDN file or manually save a CORS-blocked photo in a new tab.
- Preventable-failure resilience: upgrades legacy `http://` media URLs to `https://` when running on an `https:` page (avoiding Chrome active Mixed Content blocks in `fetch()`) and sanitizes filesystem-unsafe characters in generated filenames without changing existing valid filenames.

**Not included.** Automatic background retries beyond `fetchBlob`'s existing 5-attempt exponential backoff, or persisting the failed-photo queue across full page reloads.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement | Verified by |
|---|---|---|
| 003-R1 | WHEN `downloadAll` finishes with one or more failed photos, the system MUST retain the failed items (including each photo's precomputed target `fname` and `error` reason) and target output context (`dirHandle` in folder mode, or `null` in ZIP fallback mode), report saved/already-had/failed counts without telling the user to click Download again, and render a button labelled `Retry these failed ones` in `DownloadPanel`. | `DownloadPanel.test.tsx` (`003-R1`), `e2e/downloadphotos.spec.ts` |
| 003-R2 | WHEN `downloadAll` or `retryFailed` finishes with zero failed photos, `DownloadPanel` MUST NOT render the `Retry these failed ones` button or the failed-photo diagnostics list. | `DownloadPanel.test.tsx` (`003-R2`), `e2e/downloadphotos.spec.ts` |
| 003-R3 | WHEN the user clicks `Retry these failed ones` in folder-save mode, `retryFailed` MUST fetch and write ONLY the retained failed items into the retained child `dirHandle` without calling `listAll` or re-scanning already-saved files, requesting handle permission or falling back to `showDirectoryPicker` only if `queryPermission` reports read-write access is not currently `granted`. | `DownloadPanel.test.tsx` (`003-R3`), `e2e/downloadphotos.spec.ts` |
| 003-R4 | WHEN the user clicks `Retry these failed ones` in ZIP fallback mode (`dirHandle === null`), `retryFailed` MUST fetch ONLY the retained failed items grouped by month and save `${childName}_${month}_retry.zip` only for months with at least one newly succeeded photo (never emitting an empty `.zip` when all photos in a month fail, including during `downloadAll`). | `DownloadPanel.test.tsx` (`003-R4`) |
| 003-R5 | WHILE a bulk download or retry run is active (`busy`), `DownloadPanel` MUST disable both `Download all photos…` and `Retry these failed ones` (when present) and update `ProgressBar` and the `aria-live="polite"` status line against the count of items in the current run. | `DownloadPanel.test.tsx` (`003-R5`) |
| 003-R6 | WHEN a retry run finishes with partial failures, the retained failed list MUST narrow to only the items that still failed (with refreshed `error` reasons); WHEN a retry throws an unexpected error or the user cancels a folder/permission picker (including cancelling `showDirectoryPicker` after clicking `Download all photos…`), the existing failed list, status, and `Retry these failed ones` button MUST remain intact. | `DownloadPanel.test.tsx` (`003-R6`) |
| 003-R7 | The `Retry these failed ones` button MUST be styled solely via CSS custom properties in `src/tools/downloadphotos/base.css` and `downloadphotos.css` (no hardcoded hex values in components), achieve WCAG AAA contrast (≥ 7:1) in both light and dark themes, maintain a ≥ 44px touch target, and respect `prefers-reduced-motion: reduce`. | `DownloadPanel.test.tsx` (`003-R7`) |
| 003-R8 | WHEN one or more failed photos remain after `downloadAll` or `retryFailed`, `DownloadPanel` MUST display a failed-photos list (expanded automatically when ≤ 5 items, collapsible `<details>` otherwise) showing each failed photo's `fname`, `error` message, and an `Open photo ↗` external link (`target="_blank" rel="noopener noreferrer"`, rendered only for `http:`/`https:` URLs, plus `Thumbnail ↗` when `thumb` differs from `url`). | `DownloadPanel.test.tsx` (`003-R8`), `e2e/downloadphotos.spec.ts` |
| 003-R9 | WHEN running on an `https:` origin and a photo URL uses `http://`, `fetchBlob` MUST upgrade the request to `https://` so Chrome does not block it as active Mixed Content; `fileName` MUST replace filesystem-reserved characters (`[/\\:*?"<>|]`) with `_` while keeping all existing valid `YYYY-MM-DD_<id>.<ext>` and `undated_n<idx>.<ext>` filenames unchanged. | `DownloadPanel.test.tsx` (`003-R9`), `logic.test.ts` |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 003-D1 | Label the button `Retry these failed ones`, place it in a status/action row alongside the completion summary, and give it dedicated high-contrast amber warning-action tokens (`--retry-bg`, `--retry-hover`, `--retry-text`, `--retry-border`) in `base.css`. | Michael (label & special button), Agent (tokens & layout) | Pairs the failure count directly with its recovery button and visually distinguishes recovery from starting a full library export; contrast is >10.9:1 (WCAG AAA) in both light and dark themes. |
| 003-D2 | Keep `DirHandleLike` and `FailedDownloadItem[]` (with precomputed `fname` and `error`) in React state inside `DownloadPanel` (scoped per child via `ChildPhotos`'s `key={child.id}`). | Agent | Avoids >2 minutes of paced `listAll` pagination (160 API requests for ~4,783 photos) and preserves exact `undated_n<idx>` filenames on retry, while automatically resetting when switching child tabs or signing out. |
| 003-D3 | Name ZIP-fallback retry archives `${childName}_${month}_retry.zip` and omit empty ZIPs when 0 files in a month succeed. | Agent | Prevents overwriting or being confused with the full `${childName}_${month}.zip` saved during the initial run, and avoids dropping 0-file `.zip` archives into Downloads if a retry fails again. |
| 003-D4 | Surface per-photo error reason + `Open photo ↗` link instead of silently substituting `thumb` when `full_url` fails. | Agent | Silently saving a low-resolution thumbnail in place of an archival photo would hide data loss; showing the filename, error reason, and direct `Open photo ↗` / `Thumbnail ↗` links lets the parent inspect dead CDN objects or manually save CORS-blocked originals. |

### Constraints
- Must run 100% client-side in the browser with zero new dependencies (`001-R1`, `001-R8`).
- Must use swizzled primitives (`Button`, `Card`, `Badge`, `Text`) and CSS tokens only (`001-R9`).

### Out of scope
- Persisting `FileSystemDirectoryHandle` in IndexedDB across browser restarts (same-folder resume on `Download all photos…` already covers cross-session resume).

### Open questions
- None.
