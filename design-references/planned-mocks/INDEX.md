# Planned mocks (comp-first UI)

Confirmed brief comps for Folio redesign. Feature behavior (tap routes, persistence) stays code-first and is not specified by these images.

| File | Screen / state |
| --- | --- |
| `home-library-populated.jpg` | Private library, 2-col masonry, Home · Search · Settings |
| `home-library-empty.jpg` | Empty library + New deck |
| `home-tile-cover.jpg` | Deck tile with cover |
| `home-tile-title-only.jpg` | Deck tile, title centered, no cover |
| `deck-setup.jpg` | Full-screen new deck: name, visibility, cover, live tile preview |
| `deck-edit-canvas.jpg` | **Card edit** as a notes page (no card chrome while editing); bottom toolbar; Preview + Save |
| `card-flip-front.jpg` | **Preview** front face (opened from Preview, not the editor canvas) |
| `card-flip-back.jpg` | **Preview** back face |
| `tab-bar.jpg` | Floating nav detail |
| `session-front-type.jpg` | **Practice** front — type-in scaffold + Skip / Hint / Check FABs |
| `session-back.jpg` | **Practice** flipped answer face |
| `session-fabs.jpg` | **Practice** FAB triad (alias of front-type; correct L→R Skip · Hint · Check) |
| `session-end.jpg` | **Practice** finite end-of-session |
| `session-rung-chips.jpg` | **Practice** ladder L1 — chips / MC |
| `session-rung-tiles.jpg` | **Practice** ladder L2 — phrase tiles |
| `session-rung-type.jpg` | **Practice** ladder L3 — type-in |

`tokens-sheet` deferred until implementation locks spacing numbers.

Pinned structure: owner Pinterest Saved layout + Folio deck vocabulary. Incumbent dark palette (`#000` / surface `#16181c` / slate accents) and Bricolage-like geometric sans.

**Tile shape:** deck tiles are **rectangular portrait** (taller than wide), modest corner radius — not near-square squircles.

**Home chrome:** Folio + add only; **Search is tab-only** (no header search).

**Card edit:** notes-page canvas; insert + Front/Back in a **bottom toolbar**; tall 3:4 card only in **Preview**; flip by **tap** (subtle hint), not a Flip button.

**Practice session:** finite carousel on the preview card shape; swipe advances only (never scores); under-card FABs Skip · Hint · Check; tap flips; ladder rungs chips → tiles → type. Brief: `design-references/SESSION-BRIEF.md`. Mobbin structure notes: `design-references/session-mobbin-refs.md`.
