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

- **Home:** Header (identity/settings light), search + add, optional filters later, **2-column staggered tiles**, floating tab bar above home indicator.
- **Tile:** Tap opens deck. **Rectangular portrait** tiles (taller than wide; modest radius, not squircles). Cover fills tile; else large centered title. Meta (card count / remix) secondary, not cluttering the first glance.
- **Setup:** Three required areas before freestyle edit: (1) deck name, (2) public/private radio, (3) optional cover. Persistent **preview** of Home tile. Confirm continues into freestyle edit (or deck hub).
- **Card edit:** Full-screen **notes-page** feel — plain editable title/body on the canvas, **no card chrome while editing**. Insert actions (**text field**, **new line**, formatting) live in a **bottom toolbar**. **Preview** (before save) shows the flippable card front/back; flip belongs to preview, not the notes canvas.
- **Nav:** Floating pill — **Home** (private library) · **Search** · **Settings**.
- **Setup and card editing:** full **screens** (not sheets), same stack pattern.

## 7. Constraints and open decisions

**Constraints:** Expo React Native (iOS design authority; Android shares for now); portrait; offline beta honesty; keep `deck` terminology; Bricolage + folio-site palette are incumbent until DESIGN.md is rewritten from shipped comps; 44pt targets; safe areas; don’t break edge-swipe back on stacks.

**Builder must not invent:** Public feed as Home; “collection” wording; a locked card schema; fake network sync; Pinterest logos/colors as Folio brand.

**Confirmed:**

1. Third tab = **Settings**.
2. Deck setup and card editing = **full screens**.
3. Workflow: UI → **comp-first**; feature/interaction logic → **code-first**.

**Next:** produce the `planned-mocks/` set in `design-references/README.md` (pinned structure; no world re-roll).
