---
version: 1
slug: "src-app-tabs-index-tsx"
primary_target: "src/app/(tabs)/index.tsx"
related_targets: ["src/app/deck/[id]/index.tsx","src/app/deck/[id]/session.tsx"]
---

# Home — due-led paper library

Mode: Operate. Audience: a learner opening a private PWA to find a deck and start practice. Job: scan the shelf, see what is due, open a deck.

## Direction contract

THESIS: The private library is a shelf of typed paper plates; due work leads by scale and ink, not by a feed, a list of sets, or a moodboard of covers. Category default refused: Quizlet lists, Pinterest Saved, KnowNode black-lavender pills, floating iOS docks.

OWN-WORLD: Cool mill paper ground, pine-ink accent for due and Check, modest plate corners, Bricolage Grotesque. No pills, no true black, no lavender. Tiles are study objects: title, count, due in type. Dark is the same paper under a lamp.

STORY: The visitor sees their decks at a glance, notices which are ready, opens one, browses the stack, and runs a finite practice. Success is starting the right deck in seconds.

FIRST VIEWPORT: Top header — leaf mark, Folio, settings, add. Below, a max-width masonry of portrait plates (2 columns on phone, 3–4 on desktop). Due plates sort first, taller, pine due line. Empty: one create plate plus a ghost plate so the grid is already live. Primary action: add (header) or tap a due tile.

FORM: Due-led paper library (Karl pin). seed: none (pinned) “Due-led paper library — Light typed plates, due decks lead, top chrome, session as one card in a column with labeled Skip/Hint/Check. Not a Pinterest moodboard.”

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Scope

Keep: tiles, stacked browse, practice ladder, FSRS. Cut: Search, public, floating tab bar. Session: centered card, labeled Skip/Hint/Check, keyboard on web. Deck hub: stack in a column, Practice/Review primary.
