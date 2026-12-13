---
id: "007"
title: "Lighter homepage images"
description: "Serve the homepage banners and avatar as WebP, download only the current theme's banner, and give the site a small favicon"
status: active
date: 2026-12-13
supersedes: ["004-R1"]
superseded_by: []
scope: ["public/assets/", "src/components/landing/", "src/pages/LandingPage.tsx", "src/App.tsx", "index.html", "tools/downloadphotos/index.html", "e2e/", "AGENTS.md"]
---

# 007: Lighter homepage images

## Part 1: Summary (for humans)

**What and why.** The homepage downloads about 930 KB of images before it looks finished: both banners
(the light one at 327 KB and the dark one at 445 KB) and the 156 KB avatar, which is also the favicon.
The page shows only one banner at a time, but the browser downloads both, because the hidden one is only
made see-through. This spec makes the same pictures much smaller and stops the hidden banner from loading.

**What you get.**
- The same banner drawings and avatar, with the same crop, served as WebP: about 24 KB (light banner),
  55 KB (dark banner) and 9 KB (avatar).
- On first load the page downloads only the banner for the current theme. The other banner loads the
  first time the visitor switches to that theme; after that the light/dark cross-fade works as before.
- A 32 × 32 favicon of about 2 KB, so the browser tab no longer pulls the full avatar.

**Not included.**
- New or changed drawings, sizes, crop or position of the banner (002-R7 still applies as written).
- Link previews: `og:image`, `twitter:image` and the JSON-LD image stay on `avatar.png`, since some
  preview apps don't show WebP.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 007-R1 | The homepage banners MUST use `public/assets/banner.webp` (light) and `public/assets/banner-dark.webp` (dark): the same drawings as 004-R1's `banner.png` and `banner-dark.png`, at the same pixel size, scaled to cover and cropped as before. This replaces 004-R1's file names only. | `ThemedBannerImages.test.tsx`; `e2e/images.spec.ts` |
| 007-R2 | WHEN the homepage loads, the browser MUST download only the banner for the current theme. The other theme's banner MUST NOT be requested until the visitor first switches to that theme. | `ThemedBannerImages.test.tsx`; `e2e/images.spec.ts` (network requests on load) |
| 007-R3 | WHEN the theme changes, the banner MUST still follow it (001-R3, 002-R7). Once both banners have been shown, switching MUST cross-fade between them as before. | `ThemedBannerImages.test.tsx`; `e2e/redesign.spec.ts` (002-R7 theme test); `e2e/images.spec.ts` |
| 007-R4 | The homepage avatar MUST use `public/assets/avatar.webp`, the same picture as `avatar.png`. | `ProfileHeader.test.tsx`; `e2e/images.spec.ts` |
| 007-R5 | The homepage and the Download Photos tool MUST use `public/assets/favicon-32.png` (32 × 32 PNG) as their icon, not the full avatar. | `src/pageImages.test.ts` |
| 007-R6 | `og:image`, `twitter:image` and the JSON-LD `image` MUST stay a PNG or JPEG (today `avatar.png`), because some link-preview apps don't show WebP. | `src/pageImages.test.ts` |

### Decisions
| ID | Decision | Decided by (Michael / Agent / Agent, accepted by Michael) | Why / rejected alternatives |
|---|---|---|---|
| 007-D1 | Convert the banners and avatar to WebP (quality 82) and load only the current theme's banner. | Michael | He approved the plan on 2026-12-13 ("Go ahead"). It takes about 930 KB down to under 100 KB for a first visit. |
| 007-D2 | Keep both banner `<img>` elements, but give the other theme's image its `src` only once that theme has been active. | Agent | Keeps the existing cross-fade (001-R3, 002-R7) after the first switch. Rejected: rendering one `<img>` (loses the cross-fade); `<picture>` with `prefers-color-scheme` (doesn't follow the manual toggle); CSS background images (needs a rewrite of the banner markup and its tests). The cost is that the very first switch shows the banner background briefly while the new image loads. |
| 007-D3 | Keep the banners at their current pixel size. | Agent | The dark banner is 1376px wide and the wide band is up to 1440px, so there is nothing to trim. |
| 007-D4 | Remove `banner.png` and `banner-dark.png` from `public/assets/`; keep `avatar.png` for link previews. | Agent | Nothing loads the banner PNGs any more, and the originals stay in git history. |

### Constraints
- 002-R7 (size, position, crop) and 004-D1 (keep today's drawings) still stand; only the file format changes.
- The theme is resolved before the first render (`src/utils/theme.ts`), so the first banner chosen is the
  right one with no flash of the other.

### Out of scope
- New banner or avatar art of any kind.
- Image changes on the tool pages, other than the Download Photos favicon.
- Responsive image sets (`srcset`) for smaller screens.

### Open questions
- `og:image:width` and `og:image:height` say 512, but `avatar.png` is 400 × 400. Left as is here.
