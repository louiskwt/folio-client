# Shape brief — Folio Home + deck create/edit

Status: **confirmed** (2026-03-05 owner). Not a direction contract; comps next.

## 1. Job and audience

Learner opens Folio to scan **their private decks** and get into create, edit, or practice quickly. Visitor mode: **Operate** (task UI). Secondary job soon: mark a deck public so discovery can feature it—without turning Home into a social feed.

## 2. Outcome and proof

- Find a deck by cover or title in a 2-column tile grid.
- Create a blank deck by setting name, visibility, optional cover, and seeing a **tile preview** before cards exist.
- Edit cards on an airier freestyle surface: insert a text/editing field row; flip a card front/back (schema deferred).
- Product-specific truth: Folio decks remain field + recipe study objects; tiles are the library face of those decks.

## 3. Selected direction

- **Visual authority:** Owner Pinterest Saved/library shots bind **structure** (masonry tiles, search+add, floating pill tab bar). Incumbent Folio tokens/fonts are brand evidence; current list/editor chrome is anti-reference. Full visual-world lock happens in new-work after this brief is confirmed—not during shape.
- **Structural thesis:** Home = private library as **visual deck shelf**. Setup = **metadata + live tile preview**. Edit = **spacious card canvas** with insert row + flip.
- **Sequence:** Library → (+) setup (blank) or open deck → freestyle card edit / practice / export (practice/export out of scope for visual redesign unless needed for nav).
- **Focal moment:** Setup preview that mirrors the Home tile (cover or centered title).
- **Implementation consequence:** Replace library FlashList rows with a 2-column masonry; introduce setup route/sheet before blank deck body; rework deck/card editors for air + flip; add floating tab bar shell. Data model for flip/cover/public sync deferred where possible; UI must not invent conflicting schema.

## 4. Scope and boundaries

**In scope (planning → next comps):**

- Home private library (populated, empty, cover tile, title-only tile)
- Floating bottom nav chrome
- Blank-deck setup (name, public/private radio, cover, preview)
- Freestyle deck edit + insert text field + card flip visuals
- Reference kit under `design-references/`

**Out of scope / anti-goals:**

- Renaming deck → collection
- Building the public discovery feed in this pass (plan for it; don’t ship it as Home)
- Finalizing card data structures
- Replacing practice/export logic
- Copying Pinterest brand (only layout patterns)

## 5. States and ranges

- Library: 0 decks; ~5–40 typical; 100+ stress (scroll performance).
- Tile: with cover image; without → **title centered** in tile.
- Setup: no cover yet; public vs private selected; title empty → preview shows placeholder (e.g. “Untitled deck”).
- Edit: zero cards; one card; many cards; flip mid-edit; insert-field row visible when adding content to a card.
- Visibility: private default; public chosen with copy that discovery is coming / local until sync exists—exact legal/network copy open.

## 6. Interaction and layout

- **Home:** Header is **Folio + add only** (no search field). **2-column staggered tiles**. Search lives in the tab bar only.
- **Tile:** Tap opens deck. **Rectangular portrait** tiles (taller than wide; modest radius). Cover fills tile; else large centered title. Meta secondary.
- **Setup:** Name, public/private radio, optional cover + live Home-tile preview. Full screen.
- **Card edit:** Notes-page canvas, no card chrome; bottom toolbar (text field, new line, face Front/Back). **Preview** shows a **tall 3:4** flippable card; flip via **tap card** (subtle “Tap to flip” hint) or toolbar face control — **no Flip button**.
- **Nav:** Floating pill — **Home** · **Search** · **Settings**.

## 7. Constraints and open decisions

**Constraints:** Expo React Native (iOS design authority; Android shares for now); portrait; offline beta honesty; keep `deck` terminology; Bricolage + folio-site palette are incumbent until DESIGN.md is rewritten from shipped comps; 44pt targets; safe areas; don’t break edge-swipe back on stacks.

**Builder must not invent:** Public feed as Home; “collection” wording; a locked card schema; fake network sync; Pinterest logos/colors as Folio brand.

**Confirmed:**

1. Third tab = **Settings**.
2. Deck setup and card editing = **full screens**.
3. Workflow: UI → **comp-first**; feature/interaction logic → **code-first**.
4. **Search** = empty discovery + **seed chips only** (no my-decks list).
5. **Home** = profile strip (avatar, name, streak) above private masonry.
6. **Fields** on deck hub = collapsed by default; expand to **Front | Back** tabs with reorderable text slots (richer types later).

**Next comps:** `search-discovery-empty`, `home-with-profile`, `deck-fields-collapsed`, `deck-fields-front-tab`.
