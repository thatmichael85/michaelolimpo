---
id: "006"
title: "Icon-only social links above the tools"
description: "Show LinkedIn and GitHub as accessible icon-only buttons between the homepage bio and tools list"
status: active
date: 2026-12-11
supersedes: []
superseded_by: []
scope: ["src/components/landing/", "src/pages/", "src/index.css", "e2e/"]
---

# 006: Icon-only social links above the tools

## Part 1: Summary (for humans)

**What and why.** Move the homepage LinkedIn and GitHub links above the tools list and present them as icon-only buttons. This makes the contact links easier to find while reducing the visual weight of the row. The link names remain available to screen readers and appear visually on hover or keyboard focus.

**What you get.**
- LinkedIn and GitHub icon buttons immediately after the bio and before the tools list.
- LinkedIn keeps the yellow primary style; GitHub keeps the neutral secondary style.
- Hover and keyboard focus reveal each button's name; accessible names remain available at all times.

**Not included.**
- Changing the profile copy, tool ordering, destinations, or external-link behavior.
- Removing the existing accessible link names or keyboard focus treatment.

---

## Part 2: Detail (for agents)

### Requirements
| ID | Requirement (WHEN …, the system MUST/SHOULD/MAY …) | Verified by |
|---|---|---|
| 006-R1 | On the homepage, the LinkedIn and GitHub links MUST appear as icon-only buttons after the bio and before the tools list. Their visible labels MUST be revealed on pointer hover and keyboard focus. | `ConnectCTA.test.tsx` and homepage E2E layout/accessibility checks |
| 006-R2 | The LinkedIn button MUST retain the yellow primary style, and GitHub MUST retain the neutral secondary style. | `ConnectCTA.test.tsx` |
| 006-R3 | Each icon-only link MUST have an accessible name identifying its service and purpose, open in a new tab, and use `rel="noopener noreferrer"`. Keyboard focus MUST be clearly visible. | `ConnectCTA.test.tsx` and homepage E2E accessibility checks |
| 006-R4 | Homepage social-link spacing and tool placement MUST remain usable at mobile and desktop widths, including when the chat column is visible. | Homepage E2E layout checks at mobile and desktop widths, with and without chat |
| 006-R5 | All styling MUST use existing design tokens and respect reduced-motion preferences. | `npm run lint` and homepage E2E style checks |

### Decisions
| ID | Decision | Decided by (Michael / Agent / Agent, accepted by Michael) | Why / rejected alternatives |
|---|---|---|---|
| 006-D1 | Place the icon-only social buttons between the bio and the tools list. | Michael | The mockup keeps contact links near the introduction while making them visible before the tools. |
| 006-D2 | Keep LinkedIn primary and GitHub secondary, and reveal text labels on hover or keyboard focus. | Michael | Preserves the existing visual hierarchy while keeping icon-only controls understandable. |

### Constraints
- The static-site, theme, token, contrast, and reduced-motion requirements in active specs 001 and 002 continue to apply.
- Preserve external-link destinations and new-tab behavior.

### Out of scope
- Changes to social links outside the homepage.
- Changes to page copy, tools, chat behavior, or footer.

### Open questions
- None.
