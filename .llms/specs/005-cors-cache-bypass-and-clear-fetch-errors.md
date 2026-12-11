---
id: "005"
title: "Bypass non-CORS image cache and explain opaque fetch errors"
description: "Bypass poisoned non-CORS browser cache entries on photo fetch/retry, try alternate full-res photo URLs, and translate Failed to fetch into clear reasons"
status: active
date: 2026-12-11
supersedes: []
scope: ["src/tools/downloadphotos/", "e2e/"]
---

# 005: Bypass non-CORS image cache and explain opaque fetch errors

## Part 1: Summary (for humans)

**What and why.** On a real 4,783-photo export, one recent PNG (`2026-11-27_152200817.png`) still failed on retry and showed an unhelpful browser message (`Failed to fetch`). Two things cause this in Chrome:
1. **Non-CORS `<img>` cache poisoning**: `<Gallery>` renders recent photos in `<img>` tags without `crossOrigin`. When a `.png` uses the same URL for thumbnail and full photo on S3/OSS/CloudFront, the CDN caches a response *without* `Access-Control-Allow-Origin` (because `<img>` sends no `Origin` header and S3 omits `Vary: Origin`). Every subsequent `fetch()` hits that cached non-CORS entry and throws `TypeError: Failed to fetch`—even on retry.
2. **Opaque `Failed to fetch` wording**: Chrome uses the exact same `TypeError: Failed to fetch` whether the server omitted CORS headers on a valid photo, returned an un-CORS'd `403`/`404`, or failed at the network layer—leaving the user unsure what actually went wrong.

**What you get.**
- Always bypassing Chrome's local HTTP cache (`cache: 'no-store'`) in `fetchBlob` and `downloadOne`, defeating non-CORS `<img>` cache poisoning on the first try (with zero DevTools CORS errors) so `.png`/`.jpg` files already shown in `<Gallery>` save automatically.
- Fallback across alternate full-resolution fields (`full_url`, `photo_url`, `url`) from ChildFirst's API before declaring a photo failed (never downgrading silently to `thumb_url`).
- Clear plain-English failure explanations: when `fetch()` still throws `Failed to fetch`, an `<img>` probe checks whether the image actually loads—reporting either *"Blocked by ChildFirst CORS (photo exists — click Open photo ↗, then right-click → Save Image As)"* or *"Missing or unreachable on ChildFirst's server (click Open photo ↗ to check)"*, and formatting HTTP status errors as *"ChildFirst server returned HTTP 404 (not found)"*.

**Not included.** A server-side CORS proxy (violates `001-R1` / `001-R8`: logins and photos never touch `mikeosoft.ai`).

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement | Verified by |
|---|---|---|
| 005-R1 | `fetchBlob` and `downloadOne` MUST call `fetch(url, { cache: 'no-store' })` so Chrome always bypasses local non-CORS `<img>` cache entries (which S3/CloudFront served without `Vary: Origin`) and sends a fresh CORS request with `Origin`. | `DownloadPanel.test.tsx` (`005-R1`), `e2e/downloadphotos.spec.ts` |
| 005-R2 | WHEN ChildFirst's listing payload provides multiple distinct full-resolution URLs among `full_url`, `photo_url`, and `url`, `taggedPage` MUST retain the secondary full-resolution URLs (`altUrls`, excluding `thumb_url`/`thumb`), and `downloadAll` / `retryFailed` MUST try each candidate in order before failing the photo. | `DownloadPanel.test.tsx` (`005-R2`), `api.test.ts` |
| 005-R3 | WHEN all full-resolution fetch attempts for a photo fail, the recorded `error` string MUST be human-readable: HTTP status errors MUST state the HTTP status and meaning (e.g., `HTTP 404 (file not found on ChildFirst)` / `HTTP 403 (access denied)`), and opaque `TypeError` (`Failed to fetch` / `Load failed`) failures MUST probe the URL via `Image` (without `crossOrigin`, bounded by a timeout) to distinguish a live CORS-blocked image (`Blocked by ChildFirst CORS — photo exists; click Open photo ↗ and Save Image As`) from a dead/unreachable URL (`Unreachable or missing on ChildFirst — click Open photo ↗ to check`). | `DownloadPanel.test.tsx` (`005-R3`), `e2e/downloadphotos.spec.ts` |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 005-D1 | Always bypass browser HTTP cache (`cache: 'no-store'`) in `fetchBlob` and `downloadOne` rather than adding `crossOrigin="anonymous"` to `<Gallery>` `<img>` tags. | Agent | Verified directly against `media.taidii.com` (CloudFront + S3): non-`Origin` `<img>` responses omit both `Access-Control-Allow-Origin` and `Vary: Origin`, poisoning Chrome's disk cache, whereas fresh `Origin` requests to `media.taidii.com` return `Access-Control-Allow-Origin: *`. Using `cache: 'no-store'` in `fetch()` prevents the failure and DevTools CORS error on the first attempt while leaving `<Gallery>` untouched. |
| 005-D2 | Use a non-CORS `Image` load probe (with a short timeout) only after `fetch` fails with `TypeError` to classify CORS-blocked live images vs dead URLs. | Agent | Zero overhead on normal downloads (runs only on failed items), requires no backend proxy, and gives the parent an exact, actionable explanation instead of raw `Failed to fetch`. |

### Constraints
- Must preserve `001-R8` (100% in-browser, direct to ChildFirst only) and never silently save a low-resolution `thumb_url` in place of a full-resolution photo (`003-D4`).

### Out of scope
- Proxying CORS-blocked files through a server.

### Open questions
- None.
