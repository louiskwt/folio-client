# Folio design references

Planning kit for the private-library + freestyle deck-edit redesign. Not shipping UI.

## Owner shots (binding layout references)

| File | Use as |
| --- | --- |
| `owner-shots/pinterest-saved-library.jpg` | **Home / private library** — masonry tiles, search + add, floating bottom nav |
| `owner-shots/pinterest-discovery-feed.jpg` | Secondary cue for 2-column tiles + floating pill tab bar |
| `owner-shots/folio-current-deck-editor.jpg` | **Anti-reference** — dense editor to leave behind (more air, freestyle cards) |

## Planned mock / asset set

Comps land under `planned-mocks/` (names stable for handoff). UI work is **comp-first**; tap/feature behavior is **code-first**.

1. `home-library-populated.png` — 2-column deck tiles, mix of cover + title-only; nav Home · Search · Settings
2. `home-library-empty.png` — empty private library + primary create
3. `home-tile-cover.png` / `home-tile-title-only.png` — isolated tile component states
4. `deck-setup.png` — **full screen**: name, public/private radio, cover picker, **live Home-tile preview**
5. `deck-edit-canvas.jpg` — **full screen card edit** as notes page; bottom toolbar; Preview + Save
6. `card-flip-front.jpg` / `card-flip-back.jpg` — **preview** flip faces (not shown while editing)
7. `tab-bar.png` — floating Home / Search / Settings
8. `tokens-sheet.png` — deferred until implementation locks spacing numbers

See `planned-mocks/INDEX.md` for the generated set (`.jpg` files).

### Pass 2 (discovery + fields)
9. `search-discovery-empty.jpg` — Pinterest-like discovery chrome; empty masonry; seed chips only
10. `home-with-profile.jpg` — profile strip above private shelf; no settings FAB
11. `deck-fields-collapsed.jpg` — deck hub with Fields summary collapsed
12. `deck-fields-front-tab.jpg` — Fields expanded, Front | Back tabs, text slots

## Do not invent yet

- Public discovery feed layout (promised soon; Home stays private library)
- Final card JSON / field graph
- Cover storage / sync
