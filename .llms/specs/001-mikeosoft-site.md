---
id: "001"
title: "mikeosoft.ai (the site as it is)"
description: "mikeosoft.ai as built: a static GitHub Pages profile with small tools and an on-device Gemini Nano chat; no backend, keys or tracking"
status: active
date: 2026-12-10
supersedes: []
superseded_by: []
---

# 001: mikeosoft.ai (the site as it is)

Drafted from the existing code and the earlier design docs in `docs/superpowers/specs/` when this repo
adopted `.llms/specs/`. It records current behaviour; the design docs hold the detail.

---

## Part 1: Summary (for humans)

**What and why.** Michael's personal site, `https://mikeosoft.ai`: a static, single-page profile with a few
small tools he built, hosted for free on GitHub Pages with no backend, no API keys and no tracking.

**What you get.**
- **Homepage:** banner and avatar, headline and bio, LinkedIn button, a "Tools I've built" list, and an
  "Ask about Michael" chat that runs on the visitor's own device (Chrome's built-in Gemini Nano).
- **Marquee** (`/tools/marquee/`): turns an iPad into a full-screen light-up sign; installable, works offline.
- **ChildFirst Photo Export** (`/tools/downloadphotos/`): parents download their own child's photos from the
  ChildFirst app, in the browser, talking directly to ChildFirst.
- **Claude Quote Bar:** listed on the homepage, linking to its GitHub repo.
- System / light / dark theme, with matching banners.

**Not included.** A backend or database, accounts, analytics, server-side AI, listing private projects.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement | Verified by |
|---|---|---|
| 001-R1 | The site MUST be static (Vite build, no backend, no secrets) and deploy to GitHub Pages from `main` via `.github/workflows/deploypages.yml`, which MUST run `npm test` and `npm run build` before deploying. | the workflow |
| 001-R2 | The build MUST produce three pages: `index.html` (homepage), `tools/marquee/index.html` and `tools/downloadphotos/index.html` (`vite.config.ts` inputs). `tools/chat-evals/` is a dev-only page and is not built. | `npm run build` |
| 001-R3 | The homepage MUST show the profile header (light and dark banners cross-fading by theme), bio, LinkedIn button and the tools list from `src/components/landing/tools.ts`. Tool links that leave the site MUST open in a new tab and be marked ↗. | `LandingPage.test.tsx` |
| 001-R4 | The theme toggle MUST cycle System → Light → Dark → System, default System (follows `prefers-color-scheme`). | `src/utils/*.test.ts` |
| 001-R5 | The homepage chat MUST appear only when Chrome's Prompt API reports Gemini Nano as available or downloadable, MUST run entirely on the visitor's device, MUST be lazy-loaded (visitors without Nano never fetch it) and MUST answer only from `rules.md` + `facts.md`. While the model downloads it MUST show a percentage bar; while Chrome starts it (no download) it MUST show a bar without a percentage. | `src/components/chat/*.test.ts*`; design docs 2026-11-25, 2026-12-03 |
| 001-R6 | `src/components/chat/facts.md` ships to every visitor's browser, so it MUST contain only facts Michael is happy to publish. | review + spec 007 of personal-custom (commit scan) |
| 001-R7 | Marquee MUST work as in its design doc (`docs/superpowers/specs/2026-11-19-marquee-design.md`): setup page, one-tap play, full-screen, offline-capable PWA scoped to the marquee page. | `src/tools/marquee/**/*.test.ts*` |
| 001-R8 | ChildFirst Photo Export MUST run entirely in the browser and talk directly to ChildFirst: no analytics, cookies or tracking, and logins and photos never touch mikeosoft.ai. It MUST show its privacy notice and disclaimers. | `src/tools/downloadphotos/**/*.test.ts*` |
| 001-R9 | Changes MUST keep `npm test`, `npm run build` (0 TypeScript errors) and `npm run lint` (0 warnings) passing, and follow the design-system rules in `.llms/AGENTS.md` (swizzled primitives, tokens only, WCAG AAA contrast, reduced motion). | CI + `npm run lint` |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 001-D1 | The homepage chat uses Gemini Nano through Chrome's Prompt API. | Michael | Costs nothing, no server or keys, after a spike against WebLLM (design doc 2026-11-25). |
| 001-D2 | The site repo itself is not listed among the tools, and private projects are never listed. | Michael | Design doc 2026-12-02. |
| 001-D3 | Earlier design docs stay in `docs/superpowers/specs/` as history. New behaviour goes in `.llms/specs/`. | Agent | Adopting Michael's spec standard without rewriting history. |
| 001-D4 | Code changes ship via feature branch → PR → `build` check → merge to `main` → Pages deploy. | Michael | His publish flow for this repo. |

### Constraints
- The repo is public: no secrets or personal data beyond `facts.md` (machine-wide commit scan, personal-custom 007).
- No server: everything runs in the visitor's browser.

### Out of scope
- Re-specifying each tool in full here; the design docs in `docs/superpowers/specs/` are the detail.

### Open questions
- None.
