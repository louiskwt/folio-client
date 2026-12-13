# Folio design system

Derived from shipped UI after the library revamp (comps in `design-references/planned-mocks/`).

## Mode

**Operate** — task UI for private study decks on an installed PWA (phone Home Screen). Native iOS is follow-on.

## Brand mark

- **System:** A2b paper-fold v1 object mark — botanical leaf with a clear paper crease (quiet craft). Not a mascot.
- **Authority plate:** lavender `#c4c8ff` mark on black `#000000` app icon (`assets/images/icon.png`).
- **In-app:** transparent mark (`assets/images/folio-mark.png`) + **Folio** wordmark (Bricolage) in the Home header.
- **Mono / adaptive:** silhouette for Android monochrome; do not redraw as a face or stack of cards.
- **Do not:** substitute Expo placeholders, invent a second logo, or promote a character into the dock icon.
- Direction evidence: `design-references/brand/BRAND-NOTE.md`, locked comps in `design-references/brand/locked/`.

## Visual world

- **Type:** Bricolage Grotesque (`400` / `600` / `700`) via `@expo-google-fonts/bricolage-grotesque`.
- **Dark authority:** background `#000000`, surface `#16181c`, secondary `#8b98a5`, tab active `#c4c8ff`, tab bar `#1a1a1a`.
- **Light:** background `#f7f7f5`, surface `#ffffff`, accent slate `#334155`, follows system scheme.
- **Danger (semantic interrupt):** cool rose for Cancel / Delete / errors — dark `#ff8e8a` on wash `#2a1716`; light `#b42318` on wash `#fdeceb`. Rare; never used for primary CTAs or field options. Tokens: `danger`, `dangerWash`, `dangerWashPressed` in `src/ui/theme.ts`.
- **Radii:** `8` / `12` / `16` / pill `999` (`src/ui/theme.ts` → `radii`).
- **Space:** `4`–`28`, tab clearance `96` for floating pill.
- **Deck tile:** portrait aspect `3/4`, modest `16` radius; cover fills tile; title-only centers title + card count.

## Chrome

- Floating pill tabs: **Home · Search · Settings** (`FloatingTabBar`).
- Home header: **Folio + add** only; Search is tab-only.
- Setup and card edit are full screens (not sheets).

## Components

| Primitive | Path |
| --- | --- |
| Theme / tokens | `src/ui/theme.ts` |
| Button | `src/ui/button.tsx` |
| IconButton | `src/ui/icon-button.tsx` |
| FieldSelectSheet | `src/ui/field-select-sheet.tsx` |
| DeckTile | `src/ui/deck-tile.tsx` |
| FloatingTabBar | `src/ui/floating-tab-bar.tsx` |

## Product mapping (presentation)

- Front/Back in card edit ↔ recipe `promptField` / `answerField` (`src/domain/faces.ts`).
- Cover URIs are device-local; omitted from portable Folio JSON.
- `visibility` may be `public` locally; discovery is not shipped.
