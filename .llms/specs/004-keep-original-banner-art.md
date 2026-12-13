---
id: "004"
title: "Keep the original banner drawings in the wide banner"
description: "The full-width desktop banner keeps today's banner.png and banner-dark.png, cropped to fit; no new wide drawings are made"
status: active
date: 2026-12-11
supersedes: ["002-R14", "002-D9"]
superseded_by: ["007"]
scope: ["public/assets/", "src/components/landing/BannerBand.tsx", ".llms/docs/"]
---

# 004: Keep the original banner drawings in the wide banner

## Part 1: Summary (for humans)

**What and why.** Spec 002 put the doodle banner across the full width of the page on desktop (002-R7) and
planned new, wider light and dark drawings for it (002-R14), made by Michael with an image AI from prompts
an agent wrote (002-D9). After the redesign went live, Michael checked the site and found that today's
drawings already work in the wide strip: the light one is nearly the right shape, and the dark one loses
more to cropping but still reads well. The only obvious crop is the top of the tall teal dinosaur's head.
So the new drawings are dropped, and the wide banner keeps today's drawings.

**What you get.**
- No change to the live site: the wide banner keeps using `banner.png` and `banner-dark.png`.
- The plan for new drawings, and the image prompts written for it, are removed.

**Not included.**
- Any change to the banner's size, position or cropping. 002-R7 still applies as written.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 004-R1 | The wide banner (002-R7) MUST use today's banners, `public/assets/banner.png` (light) and `public/assets/banner-dark.png` (dark), scaled to cover the band and cropped. No new wide banner drawings are required. | `e2e/redesign.spec.ts` (002-R7 banner tests); screenshot review |
| 004-R2 | `.llms/docs/002-wide-banner-prompt.md` MUST be removed, as it only served 002-R14. | file absent |

### Decisions
| ID | Decision | Decided by (Michael / Agent / Agent, accepted by Michael) | Why / rejected alternatives |
|---|---|---|---|
| 004-D1 | Drop the new wide drawings (002-R14, 002-D9) and keep today's art in the wide banner. | Michael | He reviewed screenshots of the live site at 1440px in light and dark (2026-12-11) and was happy with the crop. Rejected: keeping 002-R14 open in case new drawings are made later. |

### Constraints
- 002-D6 still stands for the layout (banner wider than the card); its mention of new wide drawings no
  longer applies.

### Out of scope
- New banner art of any kind. Any later change to the drawings needs a new spec.

### Open questions
None.
