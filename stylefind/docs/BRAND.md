# Brand

## Name check: STYLEFIND (working name)

This was a quick public web search on 1 December 2026, **not a trademark search and not legal advice.**

| Finding | Relevance |
| --- | --- |
| **stylefind.io**: an active site, Swedish/English, “Your guide to online fashion. We curate the best stores… Explore all stores”, which helps users find brands by style, budget, region and gender | **High.** Same concept (fashion store discovery), and the obvious domain is taken. Risk of confusion and of an opposition or passing-off claim, especially if they expand to the UK. |
| StyleFind.com, launched by InStyle magazine in 2010 as a designer-fashion aggregator | Historical; current ownership and marks unknown. |
| A “StyleFind” mix-and-match fashion app (agency case study) and a branding-agency portfolio piece for a “StyleFind” shopping site | Indicates the term has been used repeatedly in fashion retail. |
| Social handles (#stylefind, @stylefind.er) | Minor, but the handles are taken. |

**Recommendation:** treat STYLEFIND as a placeholder. Before spending on marketing, commission a clearance search with a trademark attorney (UKIPO and EUIPO in classes 35, 42 and 9; USPTO in the same classes), and shortlist distinctive alternatives with available .com/.co.uk domains. The name appears in `src/components/Logo.tsx`, `public/manifest.webmanifest`, `src/app/layout.tsx`, the legal drafts and the copy, and is easy to change.

## Identity

- **Idea:** “Find it, then buy it from the shop that makes it.” Premium and editorial, not a marketplace.
- **Mark:** an original lens whose handle is a hanger hook (search + clothing), with a vermilion handle stroke. The SVG is in `public/icons/icon.svg`; PNGs are rendered with `npm run icons`.
- **Wordmark:** STYLE in ink + FIND in signal vermilion, wide tracking.
- **Type:** *Instrument Serif* (display, editorial headlines, italics for emphasis) and *Geist* (UI). Both are self-hosted via `next/font`.
- **Colour tokens** (`src/app/globals.css`, light / dark):
  - `--paper` #f7f4ef / #0f0e10: warm background
  - `--ink` #111012 / #f4f1ec: text and primary buttons
  - `--signal` #e8452c / #ff6a4d: the one action colour (search, “Visit official website”)
  - `--moss` #1d6b47: verified facts (verified domain, in stock, confirmed next-day)
  - `--amber` #9a5b00: caution (unverified, demo data, unknown information)
  - `--sponsor` #5b3fd1: reserved for “Sponsored”, so paid placements never look organic
  - `--line`, `--muted`, `--card`, `--paper-2`: neutrals
- **Components:** buttons (primary, signal, ghost, danger, link), chips/toggles, badges (verified, caution, sponsored, demo), cards with hover lift, inputs, tables, skeletons, toasts/notes, bottom sheet (mobile filters), dialogs (location picker), search combobox with suggestions, empty and error states.
- **Motion:** short fade-up reveals, a subtle card lift, and press scaling; all disabled under `prefers-reduced-motion`.
- **Honesty conventions in the UI:** unknown stock says “Stock unknown”; missing delivery says “Delivery information unavailable”; ratings always link to their source; demo listings carry a “Demo” badge.
