# Claude Quote Bar on the homepage — Design

**Date:** 2026-12-02
**Status:** Approved by Michael (2026-12-02)

## Intent
Show more of what Michael has built on mikeosoft.ai, including his public GitHub repos. Of his public repos,
only `claude-quote-bar` is a project to show; the site repo (`michaelolimpo`) is left out (Michael's call).

## Goals / non-goals
- **Goal:** add Claude Quote Bar to the existing "Tools I've built" list, linking to its GitHub repo.
- **Goal:** the homepage chat bot knows about it (`facts.md`, accuracy eval).
- **Non-goal:** a separate GitHub section, or fetching repos live from GitHub (one repo doesn't justify it).
- **Non-goal:** listing private projects.

## Approaches
1. **Add an entry to `TOOLS`; cards linking off-site open in a new tab with ↗** — chosen. Smallest change, reuses the card.
2. A separate "On GitHub" section — rejected: one card in its own section looks empty.
3. Build-time/runtime GitHub API fetch — rejected: complexity for a single repo.

## Design
- New `TOOLS` entry (last): 💬 **Claude Quote Bar**, "A Chrome extension: highlight text in a Claude chat and
  quote it into your reply with one key.", href `https://github.com/thatmichael85/claude-quote-bar`.
- A tool whose `href` is absolute `http(s)://` is external: `target="_blank"`, `rel="noopener noreferrer"`,
  arrow ↗ instead of →, and screen-reader text "(opens on GitHub)" for github.com links / "(opens in a new tab)" otherwise.
  Internal tools are unchanged (same tab, →).
- Agent's calls: emoji 💬, wording, placement last, ↗ hover nudges up-right.
