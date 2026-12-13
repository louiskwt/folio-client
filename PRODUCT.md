# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: a learner who keeps study decks on this device and returns often to open, build, or practice a deck. Typical situation: short private sessions (commute, desk, exam prep) where the library must be scannable and editing must stay light. This experimental launch is private-only.

## Product Purpose

Folio is an offline-first study PWA. A **deck** is a set of cards with named fields, a practice recipe (prompt/answer/mode), and optional export. Studying and export stay on the device. Success is: find the right deck fast, add or edit cards without friction, practice with a clear prompt/answer loop, and see when Practice or Review is ready on the tile.

## Positioning

Decks are field-structured study objects with a recipe and practice verdicts, not generic notes or social boards. Offline study and on-device export are the current mechanism. Public discovery is deferred past this experiment.

## Operating Context

- Expo Router screens under `src/app`; SQLite via `src/db`; testable rules in `src/domain`.
- Launch vehicle is an installable PWA. iOS native / App Store is follow-on.
- Library → deck hub (stacked browse) → card editor / recipe / practice session / export; Seeds remix creates a deck from a bundled list.
- Light and dark follow the system scheme. Layout is web-first: 2–4 masonry columns, top header, no portrait lock.
- Terminology stays **deck** / **card** / **field** / **recipe** / **seed** (not “collection”).

## Capabilities and Constraints

Confirmed today:

- Private decks stay on the device. New decks are always private. The `visibility` column remains in SQLite; the UI does not offer public.
- Create a blank deck (name, optional cover, live tile preview) or remix the HKDSE writing seed; edit title, fields, cards; practice (recall/spelling); export via system share sheet.
- Study and export do not use the network. Catalog account, Search, publish, and Web Push reminders are out of this experiment.

Confirmed product direction (UI and planning must assume these are real):

- **Home** is the user’s **private library**: due-led masonry of typed paper plates. Due decks sort first and read louder. Phone 2 columns, desktop 3–4, max-width shelf.
- Starting a blank deck collects: **name** and **optional cover image**, with a **live preview** of the Home tile. Seeds remix is a second door on that screen.
- Deck hub: title, fields, recipe, both-sides, Practice / Review / Schedule / Export / Add, then a swipe **CardStack** of every card (flip, not scored).
- Card editing is a full screen. Cards can **flip** (front/back). Front/Back are presentation over the recipe.

Confirmed navigation and chrome:

- Top header: **Folio + settings + add**. No floating tab bar. No Search tab.
- Settings: local **name** and **avatar**, plus a quiet PWA install note.
- Blank-deck setup and card editing are **full screens** (not sheets).
- Card preview uses a tall portrait flip card; flip is **tap**, not a Flip button.
- Session: one card in a centered column. **Skip**, **Hint**, **Check** are labeled text actions under the card (not circular FABs, not a full-width green bar). Skip/swipe never scores. Check does not auto-advance. Web: Enter = Check, arrows = Skip, H = Hint (when not typing).

Workflow preference (owner):

- **UI appearance** (screens, layout, visual polish) is **comp-first**.
- **Feature behavior** (e.g. what happens when a card/tile is tapped, practice rules, persistence) is **code-first**.

Confirmed card structure UX:

- Deck hub **Fields** = collapsed summary by default; expand **inline** with **Front | Back** tabs.
- Per face, the recipe field is the locked **heading**: renamable, not movable/removable. Extra fields can be added on Front or Back.

Confirmed practice session:

- Practice is a **finite carousel** of portrait cards in SessionPlan order.
- Scaffold **ladder**: chips → tiles → type-in (rungs 1–4, Level 5 label for phrase type).
- Scheduling is FSRS on recall targets (Practice cap 8, Review cap 20). Domain files are the source of truth.

Open / deferred:

- Public discovery, catalog accounts, Web Push reminders.
- Native App Store / `expo-notifications`. Cover-image sync.
- Field types beyond plain text.

## Brand Commitments

- Product name: **Folio**.
- Keep deck/card vocabulary.
- Type: **Bricolage Grotesque**.
- Visual world: due-led paper library — mill paper ground, pine-ink due/Check, modest plate corners. Anti-references: KnowNode black+lavender pills, Quizlet set lists, Pinterest Saved as the whole identity, Tinder FABs, Duolingo green bar.
- **Mark:** A2b paper-fold v1 object mark (leaf with paper crease) — quiet craft; not a mascot. See `design-references/brand/BRAND-NOTE.md`. App icon plate may stay dark; in-app chrome is paper, not true black.

## Evidence on Hand

- Runnable Expo app and README product model.
- Seed content: `src/seeds/hkdse-writing.ts` (real study cards).
- Direction pin: due-led paper library (Karl, experimental launch).

## Product Principles

1. **Private library first** — Home is my decks; public discovery is deferred.
2. **Deck truth** — One deck model; cover is an attribute of a deck, not a second product noun.
3. **Scan then study** — Tiles communicate a deck at a glance; due leads; practice is a finite focused carousel with labeled judgment, not aimless swiping.
4. **Edit with air** — Creating and editing cards should feel freestyle and spacious, with clear insert affordances and flip, without pretending the schema is finished.
5. **Offline honesty** — Do not imply network behavior this experiment cannot do.
