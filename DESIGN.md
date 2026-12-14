# Folio design system

Derived from the experimental-launch due-led paper library.

## Mode

**Operate** — task UI for private study decks on an installed PWA.

## Brand mark

- **System:** A2b paper-fold v1 object mark — botanical leaf with a clear paper crease (quiet craft). Not a mascot.
- **Authority plate:** still the locked dock icon (`assets/images/icon.png`).
- **In-app:** transparent mark (`assets/images/folio-mark.png`) + **Folio** wordmark (Bricolage) in the Home header.

## Visual world

- **Type:** Bricolage Grotesque (`400` / `600` / `700`) via `@expo-google-fonts/bricolage-grotesque`.
- **Light:** mill paper `#f3f4f1`, surface `#fcfdfb`, pine due/Check `#1f6a4e`, ink `#1b211c`.
- **Dark:** lamp paper `#161714`, surface `#22241f`, pine `#7eb89a`. Not true black, not lavender.
- **Danger:** cool rose for Cancel / Delete / errors. Rare; never used for primary CTAs.
- **Radii:** `8` / `12` / `16`; avatars may use pill. Chrome is plates, not pills.
- **Space:** `4`–`28`, tab clearance `32` (no floating dock).
- **Deck tile:** modest `12` radius; due plates get a pine border and due line in type.

## Chrome

- Top header: **Folio · settings · add**. Settings is a second tab with no tab bar.
- Setup and card edit are full screens (not sheets).
- Session judgment: labeled Skip / Hint / Check under the card.

## Components

| Primitive | Path |
| --- | --- |
| Theme / tokens | `src/ui/theme.ts` |
| Button | `src/ui/button.tsx` |
| IconButton | `src/ui/icon-button.tsx` |
| FieldSelectSheet | `src/ui/field-select-sheet.tsx` |
| DeckTile | `src/ui/deck-tile.tsx` |

## Product mapping (presentation)

- Front/Back in card edit ↔ recipe `promptField` / `answerField` (`src/domain/faces.ts`).
- Cover URIs are device-local; omitted from portable Folio JSON.
- `visibility` stays in SQLite; UI always writes `private`.
