# Chat: show a bar while Chrome starts its AI — Design

**Date:** 2026-12-03
**Status:** Requested by Michael ("we should show a downloading bar of the model")

## Problem
On Michael's Chrome 158 with Gemini Nano already on the device (`availability() === 'available'`), the first
`LanguageModel.create()` took **13.3 s** (cold load into memory); a warm create took 0.15 s and the reply itself 0.2 s.
Chrome fired `downloadprogress` 0 and 1 at t=0, so nothing was downloading. The panel only showed status when
`needsDownload`, so a cold start showed nothing but a "…" bubble for ~13 s.

## Design
- `useNanoChat` exposes `starting`: true while `create()` is in flight (also while a question waits on it).
- A real download (`needsDownload` and progress < 1) keeps the percentage bar, unchanged.
- Otherwise, while `starting`: "Starting Chrome's AI… The first answer can take a few seconds." with a bar that has
  **no percentage** (`role="progressbar"`, no `aria-valuenow`): a gold segment sweeps across. Chrome gives no load
  progress, so a percentage would be invented.
- It fades in after 400 ms so a warm start doesn't flash it. Reduced motion: no sweep, a static half-opacity fill.

## Approaches
1. **Bar without a percentage while starting** — chosen; honest about what Chrome reports.
2. Show Chrome's 0%→100% — rejected (that's what PR #37 removed: a bar sitting full while nothing downloads).
3. Fake timed progress (e.g. fill over 15 s) — rejected: misleading on fast or slow machines.
