---
id: "008"
title: "Search files, one font source and a prerendered homepage"
description: "Add robots.txt and sitemap.xml, self-host the homepage fonts instead of loading them from Google Fonts, and prerender the homepage HTML at build time"
status: active
date: 2026-12-13
supersedes: []
superseded_by: []
scope: ["public/robots.txt", "public/sitemap.xml", "index.html", "src/index.css", "src/main.tsx", "src/entry-server.tsx", "src/utils/useIsClient.ts", "src/App.tsx", "src/components/landing/ThemedBannerImages.tsx", "src/components/layout/Footer.tsx", "scripts/prerender.mjs", "vite.config.ts", "package.json", "e2e/", "AGENTS.md"]
---

# 008: Search files, one font source and a prerendered homepage

## Part 1: Summary (for humans)

**What and why.** A site check on 2026-12-12 found four fixes. The image fix shipped as 007. This spec
covers the other three:
- Search engines find no `robots.txt` or `sitemap.xml`, so they have to guess which pages exist.
- The homepage loads its three type families (Plus Jakarta Sans, JetBrains Mono, Gaegu) from Google Fonts,
  while the Marquee tool's fonts are self-hosted. That is two font sources, and the Google one adds two
  extra connections (and a third-party request) before the text looks right.
- The homepage HTML is an empty `<div id="root"></div>`. Until the JavaScript runs, visitors, link
  previews and crawlers that don't run JavaScript see a blank page.

**What you get.**
- `https://mikeosoft.ai/robots.txt` (allow everything, point to the sitemap) and
  `https://mikeosoft.ai/sitemap.xml` listing the three public pages: the homepage, Marquee and
  ChildFirst Photo Export.
- The homepage fonts come from the site itself (the `@fontsource` packages, like Marquee's), at the same
  weights as before. No request goes to Google.
- The built `index.html` already holds the homepage's text: name, headline, bio, LinkedIn button and the
  tools list. React then takes over the same markup ("hydration") instead of drawing it from nothing.
- The page shows the visitor's light or dark theme from the first paint, before the JavaScript runs.

**Not included.**
- Prerendering the tool pages (Marquee, Photo Export).
- Any change to what the homepage looks like once loaded.
- The banner images in the prerendered HTML: they still appear once the JavaScript knows the theme, as today
  (see 008-D4).

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 008-R1 | The site MUST serve `/robots.txt` that allows all crawlers and names `https://mikeosoft.ai/sitemap.xml`. | `src/seoFiles.test.ts` |
| 008-R2 | The site MUST serve `/sitemap.xml` listing exactly the canonical URLs of the built pages (001-R2): `/`, `/tools/marquee/`, `/tools/downloadphotos/`. | `src/seoFiles.test.ts` |
| 008-R3 | The homepage MUST NOT load fonts from Google Fonts (or any other third-party host). Plus Jakarta Sans (400, 500, 700, 800), JetBrains Mono (500, 600) and Gaegu (700) MUST come from the self-hosted `@fontsource` packages, latin and latin-ext subsets (Gaegu: latin only). | `src/siteFonts.test.ts`; `e2e/homepage.spec.ts` (001-R9 fonts loaded) |
| 008-R4 | The Marquee offline cache MUST NOT grow because of the homepage fonts: the service worker MUST NOT precache them. | `src/siteFonts.test.ts` (config check); build output |
| 008-R5 | `npm run build` MUST write the homepage's rendered markup into `dist/index.html` inside `<div id="root">`, so the name, headline, bio, LinkedIn link and tools list are in the HTML before any JavaScript runs. The build MUST fail if it cannot. | `src/entry-server.test.tsx`; `e2e/prerender.spec.ts` |
| 008-R6 | WHEN the prerendered page loads, the client MUST hydrate it (`hydrateRoot`) without hydration errors, whatever theme the visitor has stored or their OS prefers. WHEN the root is empty (the dev server), it MUST render normally (`createRoot`). | `src/entry-server.test.tsx`; `e2e/prerender.spec.ts` |
| 008-R7 | The prerendered markup MUST NOT depend on the visitor: theme-dependent parts (theme toggle state, banner image sources) and the footer's host and year are filled in after hydration. 007-R2 still holds: no banner is requested before the theme is known, and then only the current theme's. | `src/entry-server.test.tsx`; `e2e/images.spec.ts` |
| 008-R8 | WHEN the homepage loads, `<html data-theme>` MUST be set to the visitor's theme (stored choice, else OS preference) by an inline script in `<head>`, before the body paints. | `src/siteFonts.test.ts` (head script behaviour); `e2e/prerender.spec.ts` |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 008-D1 | Self-host the three families with `@fontsource` (latin + latin-ext) and drop the Google Fonts link. | Agent, from Michael's site-check task ("move to a single font source") | Marquee already uses `@fontsource`. Google served more subsets (Cyrillic, Vietnamese, Korean for Gaegu); the site's text is English, and Gaegu's Korean set alone is over a hundred files. Rejected: moving Marquee to Google Fonts (third party, breaks Marquee offline). |
| 008-D2 | Prerender with a second, SSR build of `src/entry-server.tsx` (`renderToString`) and a small Node script that writes the result into `dist/index.html`. | Agent | Smallest change: no new dependency, no router, no framework. Rejected: a prerender plugin or headless browser (new dependencies, slower builds), a framework such as Next or Astro (a rewrite). |
| 008-D3 | The first client render matches the server: `useIsClient()` (`useSyncExternalStore`, server snapshot `false`) gates the visitor-specific output; React re-renders with the real values straight after hydration. | Agent | Avoids hydration mismatches (React 19 does not repair mismatched attributes in production). The theme state itself is still read on the client at start-up, so nothing flashes. |
| 008-D4 | Banner `<img>`s are in the prerendered HTML without a `src`; the current theme's image gets its `src` after hydration. | Agent | The server can't know the theme, and giving either banner a `src` would download the wrong one for some visitors (007-R2). The banner appears when the JavaScript runs, as it does today. |
| 008-D5 | The footer (`© year host`) is empty in the prerendered HTML and filled after hydration. | Agent | Host and year depend on where and when the page is opened. Rejected: baking the build year in (stale after New Year until the next deploy, and adds a build-time constant). |

### Constraints
- 001-R1: static site, GitHub Pages. The SSR bundle is a build-time tool only, written to `dist-ssr/` (git-ignored) and never deployed.
- 001-R9 and the e2e font checks still apply: every family and weight the homepage uses must be loaded.
- Code that runs at module load must not touch `window`, `document` or `localStorage` (the SSR build runs it in Node). Today's code already guards these (`src/utils/theme.ts`, `src/utils/hostname.ts`); effects only run in the browser.

### Out of scope
- Prerendering `/tools/marquee/` and `/tools/downloadphotos/`.
- `lastmod` in the sitemap (it would go stale; crawlers ignore it when it is wrong).

### Open questions
- None.
