# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (PWA). iOS native / App Store is a follow-on launch, not this one.

## Users

Primary: a learner who keeps study decks on their phone and returns often to open, build, or practice a deck. Typical situation: short private sessions (commute, desk, exam prep) where the library must be scannable and editing must stay light. Secondary (soon): the same person publishing decks for others to discover and study.

## Product Purpose

Folio is an offline-first study app. A **deck** is a set of cards with named fields, a practice recipe (prompt/answer/mode), and optional export. Studying and export stay on the device. A quiet Web Push reminder can say when Practice or Review is ready; that path needs HTTPS, a signed-in account, and (on iPhone) Folio added to the Home Screen. Success is: find the right deck fast, add or edit cards without friction, practice with a clear prompt/answer loop, and return when the schedule says it is time.

## Positioning

Decks are field-structured study objects with a recipe and practice verdicts, not generic notes or social boards. Offline study and on-device export are the current mechanism; public discovery is a near-term product promise layered on the same deck model—not a separate “collection” product.

## Operating Context

- Expo Router screens under `src/app`; SQLite via `src/db`; testable rules in `src/domain`.
- Library → deck editor → card editor / recipe / practice session / export; Seeds remix creates a deck from a bundled list.
- Portrait-locked mobile; light and dark follow the system scheme.
- Terminology stays **deck** / **card** / **field** / **recipe** / **seed** (not “collection”).

## Capabilities and Constraints

Confirmed today:

- Private decks stay on the device. A deck can be marked public. It is published only when `EXPO_PUBLIC_FOLIO_API` is set and the learner is signed in to the SynapseCore dev catalog.
- Create blank deck or remix a seed; edit title, fields, cards; practice (recall/spelling); export via system share sheet.
- Study and export do not use the network. Search, publish, and reminders call SynapseCore only when `EXPO_PUBLIC_FOLIO_API` is set. With no URL, Search stays on the device and reminders stay off.
- Reminders upload next-due timestamps and waiting counts only — never cards. One daily ping at a chosen local hour if work is due, plus at most one extra Review ping later that day before 21:00. Caught-up learners get silence. Learning-step minutes do not each get a notification.

Confirmed product direction (UI and planning must assume these are real):

- **Home** is the user’s **private library**, laid out like a Pinterest Saved-style masonry tile grid (2 columns), not a simple list.
- Starting a deck (blank, not remix) collects: **name**, **public or not** (radio), and **optional cover image**, with a **live preview of how the deck tile will look** on Home.
- Deck editing becomes freer and airier: insert a text/editing field row for card content; cards can **flip** (front/back). Card data-model details are deferred; UI must not invent a conflicting schema.
- The dev catalog is live. Home remains the private library. Discovery stays off until `EXPO_PUBLIC_FOLIO_API` is set, and it does not replace the private grid.

Confirmed navigation and chrome:

- Floating bottom nav: **Home** (private library), **Search**, **Settings**.
- Home header: **Folio + add** only — Search is **tab-only** (no duplicate header search).
- Blank-deck setup and card editing are **full screens** (not sheets).
- Card preview uses a tall portrait flip card; flip is **tap / subtle control**, not a Flip button.

Workflow preference (owner):

- **UI appearance** (screens, layout, visual polish) is **comp-first**.
- **Feature behavior** (e.g. what happens when a card/tile is tapped, practice rules, persistence) is **code-first**.

Confirmed discovery + Home identity:

- **Search** is empty **discovery** for now: search field + **seed chips only** (no private-deck list). Guide chip labels (Writing / Vocab / Math / HKDSE); only live seeds open remix.
- **Home** includes a light **profile strip** (avatar, name, streak, subtle **decks created** count under streak) above the private shelf.
- **Settings** edits local profile **name** and **avatar** (device-only).

Confirmed card structure UX:

- Deck hub **Fields** = **A + B**: collapsed summary by default; expand **inline** with **Front | Back** tabs.
- Per face, the recipe field is the locked **heading** (bold card identifier): renamable, not movable/removable. Extra fields (hints, cues, …) can be added on Front or Back; they are renamable, removable, drag-reorderable, and appear under the heading on both faces. Type chip **Text** for now.
- Mock reference: `design-references/mock-options/fields/A-collapsed.jpg`, `B-inline-*.jpg`.

Confirmed practice session direction (UI comps first; algorithm deferred):

- Practice is a **finite carousel** of portrait cards in SessionPlan order (hard start and end). Swipe / Skip **advances only and never scores**.
- Under-card FABs: **Skip (X)** = advance without credit; **Hint** = soft help (not full reveal); **Check** = score the current scaffold attempt. Check does not auto-advance.
- **Tap** flips front/back (same ritual as Preview). Flip is peek/reveal, not Check.
- Scaffold **ladder** on the card interior (level assumed on the plan item later): **chips/MC** for short answers → **tiles** for phrases → **type-in** for exact recall. Scheduler / mastery engineering is a follow-on branch.
- Mock reference: `design-references/SESSION-BRIEF.md`, `design-references/planned-mocks/session-*.jpg`.

Open / deferred:

- Where cover images are stored and how public decks sync.
- Native App Store / `expo-notifications`. Discovery masonry beyond the current Search catalog. Cover-image sync.
- Field types beyond plain text; Heading/Body default names vs recipe-mapped names.
- Practice mastery / scaffold level storage and sequencing algorithm (comps assume levels 1–3 only).

## Brand Commitments

- Product name: **Folio**.
- Keep deck/card vocabulary.
- Incumbent app already uses **Bricolage Grotesque** and a folio-site-aligned light/dark palette in `src/ui/theme.ts`. Visual world decisions for the redesign are owned by new-work; do not treat the current compact list/editor chrome as the target look.
- Binding layout references supplied by the owner: Pinterest-style private library grid + floating bottom nav (attached Saved/Home screenshots under design references).
- **Mark:** A2b paper-fold v1 object mark (leaf with paper crease) — quiet craft; not a mascot. See `design-references/brand/BRAND-NOTE.md` and `DESIGN.md`.

## Evidence on Hand

- Runnable Expo app and README product model.
- Seed content: `src/seeds/hkdse-writing.ts` (real study cards).
- Owner screenshots: Pinterest masonry + floating tab bar; current Folio deck editor (dense list/fields) as the anti-reference for air and freestyle editing.
- No cover-image library or public feed data yet; mockups may use synthetic covers labeled as such.

## Product Principles

1. **Private library first** — Home is my decks; public discovery extends Folio, it does not replace ownership.
2. **Deck truth** — One deck model; visibility and cover are attributes of a deck, not a second product noun.
3. **Scan then study** — Tiles must communicate a deck at a glance (cover or centered title); practice is a finite focused carousel with judgment in FABs, not aimless swiping.
4. **Edit with air** — Creating and editing cards should feel freestyle and spacious, with clear insert affordances and flip, without pretending the schema is finished.
5. **Offline honesty** — Do not imply network behavior the beta cannot do; when previewing public, be clear about what is local now vs promised soon.
