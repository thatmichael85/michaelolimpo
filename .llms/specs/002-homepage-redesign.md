---
id: "002"
title: "Homepage redesign: one bold element, a real type scale, clearer hierarchy"
description: "Homepage visual pass: banner as the one bold element, a type scale with a larger name, offset shadows only on links and the card, no bio box, GitHub link"
status: active
date: 2026-12-10
supersedes: []
superseded_by: ["004"]
scope: ["index.html", "src/index.css", "src/pages/", "src/components/landing/", "src/components/layout/", "src/design-system/", "public/assets/", "e2e/"]
---

# 002: Homepage redesign: one bold element, a real type scale, clearer hierarchy

## Part 1: Summary (for humans)

**What and why.** A design review of mikeosoft.ai (2026-12-10, after the font and toggle fixes in PR #41) found
that the page has a strong personal element, the doodle banner, but spreads its personality over many
small decorations. Every block also gets the same ink border and offset shadow, so nothing leads. The name is only 24px,
and the bio is set nearly as bold and as large as everything else. On desktop, a 600px card floats alone in
a wide empty canvas unless the chat column shows. This spec makes the banner the one bold element and quiets
everything around it. It sets a type scale, uses the offset shadow only on things you can click, and adds a
GitHub link. The palette, the ink-outline style, light and dark themes, the tools and the chat all stay.

**What you get.**
- The banner as the page's one memorable element: on desktop it runs the full width of the page behind
  the top of the cards, with new wider light and dark drawings so it stays sharp.
- Your name as the clear headline (about 36px), with calmer body text in a proper type scale.
- The bio as plain text under your name, not boxed like a button.
- The offset shadow only on the card and on things you can click (tool links, buttons, the theme toggle).
- Fewer decorations: the emoji tiles and the dot-grid background go; the "Hi!" sticker stays.
- A GitHub link next to LinkedIn.
- A footer in the body font instead of a code font.
- A new bio line in your words: "I build enterprise products that power Meta's employees to move fast." Your
  title ("AI Guide & Systems Builder") and "Father of 3 kids, drowning in love and work." stay.

**Not included.**
- New tools, new pages, or changes to Marquee, ChildFirst Photo Export or the chat's behaviour.
- A new palette or a new typeface (Plus Jakarta Sans, Gaegu and JetBrains Mono stay).
- New copy invented by an agent: wording beyond the bio line Michael supplied stays as it is.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement | Verified by |
|---|---|---|
| 002-R1 | The homepage MUST use one type scale, defined as tokens in `tokens.css`, from these steps (px): 12, 14, 16, 17, 21, 28, 36. The name (h1) MUST be 36px on viewports ≥ 768px and at least 28px below that. Body copy MUST be 16–17px. | e2e: computed sizes of h1, bio, tool name, tool description |
| 002-R2 | The bio's first line MUST be set in weight 400–500, not 600+. Weights in use on the homepage MUST be limited to 400, 500, 700 and 800 of Plus Jakarta Sans (plus Gaegu 700, JetBrains Mono where code is shown), and every weight in use MUST be loaded. | e2e: existing "every family and weight … is actually loaded" test, plus a weight check |
| 002-R3 | Body copy in Plus Jakarta Sans MUST get a word-spacing token (`--word-space-body`, starting value 0.05em) so word gaps read clearly at 14–17px. Headings are unchanged. | e2e: computed `word-spacing` on bio and tool description; visual check |
| 002-R4 | The bio MUST NOT be rendered as a bordered or shadowed box. It sits as text directly under the profile header. | e2e: `.bio-block` has no border and no box-shadow |
| 002-R5 | The offset shadow (`--shadow-pop*`) MUST appear only on the outer profile card, the chat card, and interactive elements (links styled as cards or buttons, buttons, the theme toggle). Non-interactive blocks MUST have no offset shadow. | e2e: every element with a non-none box-shadow is the card, the chat card, or an `a`/`button` (or contains one as its only child) |
| 002-R6 | The tool list MUST NOT show emoji tiles. Each tool shows its name, description and the →/↗ marker (the marker stays; it tells on-site from off-site links). | `ToolsShowcase.test.tsx`; e2e: no `.tool-emoji` |
| 002-R7 | On viewports ≥ 1024px the banner MUST be wider than the profile card: it spans the page width (or at least 960px) behind the top of the card, and the card overlaps its lower edge. Below 1024px the banner stays inside the card as today. Light and dark banners MUST still cross-fade by theme (001-R3). | e2e: banner box wider than card at 1440px; equal-or-narrower at 390px; screenshot review |
| 002-R8 | The page MUST show a GitHub link (`https://github.com/thatmichael85`) next to the LinkedIn button, opening in a new tab with an accessible name that says it opens on GitHub. LinkedIn stays the primary (yellow) button; GitHub is the secondary style. | `ConnectCTA` unit test; e2e: link role, name, href, target |
| 002-R9 | The footer MUST be set in the body font, not monospace, and read `© <year> mikeosoft.ai` (hostname still from `window.location.hostname`). | `Footer.test.tsx` |
| 002-R10 | The dot-grid canvas MUST be removed: the page background is the plain `--bg-canvas` colour in both themes, with no background image. The "Hi!" sticker stays. The "Visual Aesthetic" line in `.llms/AGENTS.md` MUST drop "dot-grid canvas" in the same PR. | e2e: computed `background-image` of `body` is `none`; screenshot review |
| 002-R11 | Everything in 001-R9 still holds: tokens only, WCAG AAA text contrast in both themes, reduced motion respected, the theme toggle clears every card at 320–1440px (existing e2e), and all homepage text uses the site families (existing e2e). | existing e2e + `npm run lint` |
| 002-R12 | The PR MUST include before/after screenshots at 390px (dark) and 1440px (light), with and without the chat shown. | PR description |
| 002-R13 | The bio's first line MUST read exactly: "I build enterprise products that power Meta's employees to move fast." The headline "AI Guide & Systems Builder" and the second bio line stay. `src/components/chat/facts.md` (Work) MUST say the same, so the chat agrees with the page. | `BioBlock.test.tsx`; `facts.md` review |
| 002-R14 | The wide banner (002-R7) MUST use new light and dark drawings made for a wide strip, at least 2880 × 600 px (sharp at 1440px wide on 2x screens), in the same doodle style and subjects as today's banners, with the important figures kept clear of the lower 100px the cards cover. Michael generates them with an image AI from the prompts in `.llms/docs/002-wide-banner-prompt.md` (002-D9). They are served as WebP or PNG under 400 KB each. Today's banners stay for the in-card banner below 1024px. | asset dimensions check (unit test); screenshot review |

### Decisions
| ID | Decision | Decided by | Why / rejected alternatives |
|---|---|---|---|
| 002-D1 | The banner is the one bold element; everything else is quiet. | Agent (to be accepted by Michael) | It's the only element specific to Michael (the doodles echo "father of 3"). Making the name, bio box and tool tiles all compete for attention left nothing leading. |
| 002-D2 | The offset shadow means "you can press this". | Agent (to be accepted by Michael) | Visual structure should carry information; on the bio box the shadow falsely suggested a button. Rejected: removing the shadows everywhere, which loses the site's tactile look. |
| 002-D3 | Type scale steps 12/14/16/17/21/28/36 px. | Agent (to be accepted by Michael) | A classical scale (Bringhurst) with one body-size step added (17) for the bio. Rejected: today's 15/14/24 mix, where the name barely outranks the body. |
| 002-D4 | Drop the emoji tiles rather than replace them now. | Agent (to be accepted by Michael) | All three were identical yellow squares that didn't help tell tools apart. Thumbnails or per-tool doodles can come later in their own spec if wanted. |
| 002-D5 | Remove the dot-grid canvas; keep the "Hi!" sticker. | Michael | The dot grid is the decoration that says least about Michael; the sticker adds warmth at the avatar. |
| 002-D7 | Rewrite the bio line, keep the headline, with Michael's wording (lightly edited from "I build entperise products to power the employees of Meta to move fast"). | Michael | The headline and the old bio said the same thing twice; the new line says what he actually does. |
| 002-D8 | Change the footer to the body font, reading `© <year> mikeosoft.ai` (002-R9). | Michael (after seeing the comparison) | The monospace footer was the only code-font text on the page. |
| 002-D9 | The wide banners are generated by Michael with an image AI, from prompts an agent writes, as the current banners were. | Michael | Agents here can't generate images; keeping the same tool keeps the style consistent. |
| 002-D6 | Desktop layout: banner wider than the card (002-R7), with new wide drawings (002-R14), rather than a wider card or a two-column profile. | Michael (after seeing the mockup) | Gives the memorable element room on wide screens without stretching body text past comfortable line lengths (~65–75 characters). Rejected: a 900px card (lines too long), and profile/tools side by side (collides with the chat column). |

### Constraints
- Public repo: no personal data beyond what is already public on the site and in `facts.md`.
- Static site, no backend (001-R1). Astryx primitives stay swizzled, not forked (001-R9).
- The chat layout (`.landing-wrapper--with-chat`) must keep working; e2e already shows the chat by stubbing the
  Prompt API.

### Out of scope
- Other copy changes to the headline and bio beyond 002-R13.
- Tool thumbnails or per-tool illustrations.
- The Marquee and ChildFirst Photo Export pages.

### Open questions
None.
