# Folio

Folio is a study app. A **deck** is a private set of cards on this device. Each deck names its fields, chooses which field is the prompt and which is the answer, and can be practiced or exported. Studying and export stay on the device. The launch vehicle is an installable PWA; iOS native is follow-on.

The private library stays on the device. Theme vocabulary ships as public decks that every install can open. This experiment has no remote catalog, accounts, or reminders. `src/app` is the screens, `src/db` is SQLite, `src/domain` is the rules the tests cover.

## Run

```bash
npm install
npx expo start
npm test
```

Web (PWA) export needs the same COOP/COEP headers as `expo start --web`, or wa-sqlite will not open:

```bash
npm run web:export
npm run web:serve
```

`scripts/serve-web.mjs` serves `dist/` with those headers. Put `public/sw.js` and `public/manifest.json` on the same origin; the service worker is push-only and does not cache the app shell.

`npm test` runs Vitest on `src/domain/**/*.test.ts` only. Screen behavior and SQL are checked by using the app.

`npm run reset-project` is leftover from the Expo template. It moves `src/` aside and replaces it with a blank app. Leave that script alone.

## Where a change goes

Screens load and save through `src/db/decks.ts`. That module calls `src/domain` for decisions, then writes SQLite. `src/domain` imports nothing from React, Expo, or the database, which is why the tests can run it directly.

| Change | Start here | It connects to |
| --- | --- | --- |
| What counts as a right answer | `src/domain/practice.ts` | `session.tsx` records the verdict and shows the text |
| Field names, order, or what happens when one is removed | `src/domain/fields.ts` | `addDeckField`, `removeDeckField`, `moveDeckField`, `applyFields` in `src/db/decks.ts` |
| A new export format, or the shape of an existing one | `src/domain/export.ts` (`buildExport`) | The `FORMATS` list in `src/app/deck/[id]/export.tsx`. Mime type and UTI ride along on `BuiltExport` |
| How the file is handed to the OS | `src/export/share.ts` | Contents are already a string by the time this runs |
| What is stored, or a new query | `src/db/client.ts` for the table, `src/db/decks.ts` for the read and write | `src/domain/types.ts` when the in-memory `Deck` shape changes |
| Reminder copy or tap routing | `src/domain/reminders.ts` | Home `?due=` (push is deferred) |
| A new screen | a file under `src/app` | the `Stack.Screen` in the layout that owns that route |
| Another bundled list | a `SeedList` beside `src/seeds/hkdse-writing.ts` | HKDSE writing stays on `/seeds`. Theme decks are public at `/public`. `remixSeed` already accepts any seed |
| Color, type, spacing | `src/ui/theme.ts` | screens call `useAppStyles()` and pass the result into `Button` |

`@/` is `src/` (`tsconfig.json` paths).

Import direction:

```
src/app      →  db, domain, seeds, export, ui
src/db       →  domain, seeds/types
src/export   →  domain (the BuiltExport type), expo-file-system, expo-sharing
src/seeds    →  domain/types
src/domain   →  domain only
```

Put a rule in `src/domain` when the answer should be testable without the phone. Put a write in `src/db/decks.ts` when the database has to change. Put layout and copy in the route file.

## Routes

File paths under `src/app` are the routes. The root stack is `src/app/_layout.tsx`.

| Route | File | What it does |
| --- | --- | --- |
| `/` | `src/app/(tabs)/index.tsx` | Private library. Due-led masonry of deck tiles. Public theme decks are listed when the library is empty, and linked for everyone |
| `/settings` | `src/app/(tabs)/settings.tsx` | Local name, avatar, PWA install |
| `/public` | `src/app/public/index.tsx` | Public theme decks available to every install |
| `/public/[id]` | `src/app/public/[id].tsx` | Reads one public theme deck. Add to library copies a private deck |
| `/seeds` | `src/app/seeds.tsx` | HKDSE writing seed, plus a door to the public theme decks |
| `/deck/[id]` | `src/app/deck/[id]/index.tsx` | Title, fields, recipe summary, review-misses switch, card previews, delete |
| `/deck/[id]/recipe` | `recipe.tsx` | Mode, prompt field, answer field. Each tap is saved immediately |
| `/deck/[id]/session` | `session.tsx` | Practice, one card at a time |
| `/deck/[id]/export` | `export.tsx` | Pick a format, preview the first lines, share |
| `/deck/[id]/card/[cardId]` | `card/[cardId].tsx` | Edit one card. The id `new` inserts |

`/deck/[id]` has its own stack in `src/app/deck/[id]/_layout.tsx`. The root layout hides its header for that path so these titles show.

`useLocalSearchParams` can return a string or a string array. Screens pass ids through `routeParam` in `src/ui/route-param.ts` before using them.

The library and the deck screen reload from SQLite inside `useFocusEffect`. Other screens load once in `useEffect`. There is no global store: the component holds the view model in `useState`, and a mutation calls `decks.ts` and then reloads.

## The deck

The full record is `Deck` in `src/domain/types.ts`. Export, Folio JSON, and the domain tests use that type. Screens usually hold a smaller view from `src/db/decks.ts`:

| Type | Used by | Contains |
| --- | --- | --- |
| `DeckSummary` | Library | id, title, card count, parent title, updated time |
| `DeckDetail` | Deck editor, recipe, card editor | fields, recipe, review flag, and a one-line preview per card |
| `SessionPlan` | Practice | recipe, review flag, ordered card ids |
| `StoredCard` | Practice and the card editor | one card's values |
| `Deck` | Export | everything, including attempts |

A deck has:

- **fields** — ordered names. A card's values are `Record<field name, string>`.
- **recipe** — `promptField`, `answerField`, and `mode` (`recall` or `spelling`). The recipe is the practice rule, and it lives on the deck.
- **cards** — each card has an id and values. SQLite stores `position`. A full `Deck` builds `order` and a `Map` keyed by id in one pass. That map is for export, not for the list or the session.
- **attempts** — an append-only log. A verdict is `right`, `wrong`, or `shown`.
- **reviewMisses** — when on, a session keeps cards whose newest attempt is `wrong`.
- **parent** — the seed id and title this deck was copied from, or null. Both are stored on the deck. Later edits to the seed module leave existing copies as they are.
- **visibility** — stored, and always `private` in this beta.

A blank deck from `createDeck` starts with fields `headword`, `sense`, `example` and a recall recipe that asks `sense` and checks `headword`. It has no cards.

`cardPreview` is the first field, in field order, that has text. The deck screen lists that string. Edges between cards are not stored yet.

## Tables

`getDatabase()` in `src/db/client.ts` opens `folio.db` once. The root layout calls it before the splash hides, so the library can read synchronously on focus.

`PRAGMA user_version` is the schema version. A new file is created at version 2. A version 1 file is renamed in place (`pieces` to `decks`, `rows` to `cards`, `cells` to `"values"`, and the id columns to match). After version 2, `migrate` returns. Changing the `SCHEMA` string leaves an existing file untouched. A new column or table needs its own version branch in `migrate`. During development, reinstalling the app (or deleting the database) rebuilds a version-2 file.

Tables:

- `decks` — one row per deck. The recipe is three columns (`recipe_prompt_field`, `recipe_answer_field`, `recipe_mode`). `review_misses` is 0 or 1. `parent_id` and `parent_title` are nullable.
- `fields` — primary key `(deck_id, name)`, plus `position`.
- `cards` — `"values"` is a JSON object of field name to string. The column is quoted because `values` is a SQL keyword. `position` is the scan order.
- `attempts` — one row per Check or Show. `card_id` points at the card.

`PRAGMA foreign_keys` is on, and the tables declare no foreign keys. `deleteDeck` and `deleteCard` remove the child rows themselves. Deleting a card also deletes its attempts and renumbers the remaining positions from 0.

Ids for decks, cards, and attempts come from `createId` (`expo-crypto` UUID). The route param `new` is an insert sentinel in `saveCard`, and it is never stored.

## Practice

`session.tsx` loads a `SessionPlan`, then the card at the current index.

**Check** calls `checkResponse`. An empty draft is refused and nothing is written. A recipe whose prompt and answer are the same field is refused the same way. Otherwise both sides are trimmed and lowercased. A match is stored as `right`. Any other text is stored as `wrong`, and the screen shows the expected value.

**Show response** writes `shown` with whatever is in the box and displays the expected value. The comparison helper is not used.

**Next** advances without writing. On the last card the button leaves the session.

Spelling draws `spellingMask` above the field: a middle dot per character, spaces kept. The match rule is the same one recall uses.

`getSessionPlan` applies the misses filter in SQL. For each card it takes the newest attempt (`created_at`, then `rowid`) and keeps the card when that verdict is exactly `wrong`. A card with no attempts stays out. A later `shown` or `right` becomes the newest attempt, so the card leaves the misses list until something records `wrong` again.

Practice is enabled on the deck screen when `recipeIsPracticable` is true (prompt and answer are different and non-empty) and the deck has at least one card. `saveRecipe` will still store a same-field recipe; the screen then turns Practice off and explains why.

## Fields

`validateFieldName` requires a letter first, then letters, digits, and spaces, and rejects a name that matches an existing field case-insensitively. `removeField` keeps at least one field.

`applyFields` is the write path after add, remove, or reorder:

1. Replace the `fields` rows.
2. Rewrite every card's JSON so the keys are exactly the current names. A new field is stored as `""`. A removed field's text is dropped.
3. If the recipe named a field that is gone, `recipeForFields` points the prompt at the first field and the answer at the next different one (or the same one, when a single field remains).

The card editor uses a multiline input when the field name is `example`. Every other field is a single line. That check is in `card/[cardId].tsx`.

The title input is local state and is written on end editing. A blank title is stored as `Untitled deck`.

## Export

`buildExport(deck, format)` returns the filename, mime type, UTI, and the string. The export screen builds it for the preview and again when sharing. `shareExport` writes `Paths.cache / filename` (replacing a file of the same name) and calls `Sharing.shareAsync`.

| Format | File | Contents |
| --- | --- | --- |
| `folio` | `<slug>.folio.json` | Version-2 Folio file: recipe, parent, attempts, and values limited to the current fields. Newlines inside a value stay |
| `markdown` | `<slug>.md` | Title, remix line, recipe line, one section per card. The heading is the first field, or `Card N` |
| `csv` | `<slug>.csv` | Header plus one line per card. Comma, quote, and newline are quoted |
| `anki` | `<slug>.anki.txt` | `#separator:Tab`, `#html:false`, `#columns:<fields>`, then one tab-separated line per card. Tabs and newlines inside a value become spaces |
| `quizlet` | `<slug>.quizlet.txt` | Prompt field, tab, then the answer and the other fields joined with ` — `. Same flattening as Anki |

The filename slug is `exportBaseName`: lowercased, accents stripped, non-alphanumerics become hyphens. An empty slug becomes `deck`.

`parseFolioJson` reads a Folio file back into a `Deck`. Card order becomes `order`, and the cards go into the map. `createdAt` and `updatedAt` come back as 0. Export writes version 2. The parser still accepts a version 1 file (`piece`, `rows`, `cells`, `pieceId`, `rowId`). The round trip is tested. No route calls the parser yet. An import screen would read a file, call `parseFolioJson`, and need a new insert function in `src/db/decks.ts` (the current writers create a blank deck or copy a seed).

## Seeds

A `SeedList` (`src/seeds/types.ts`) is id, title, summary, disclaimer, fields, recipe, and cards of values. It is a module, not a database row.

`hkdseWritingSeed` is the writing list: 40 cards, fields `headword`, `part of speech`, `sense`, `pattern`, `example`, `paper`, recall from `sense` to `headword`.

`edbThemeSeeds` is the theme pack: about 3000 cards across ten decks, fields `word`, `meaning`, `example`, `related words`, `pair`, `level`, recall from `meaning` to `word`. The meaning carries the English sense and a short traditional Chinese gloss. `publicThemeDecks` lists those ten as public decks. Every install can open them from Home or `/public`. Adding one copies a private deck.

`remixSeed` inserts a new deck, copies the seed id and title into `parent_id` and `parent_title`, copies fields and cards under new ids, and returns the deck id. Attempts are not part of a seed. The copy is private. `deckIdForParent` finds the newest copy already made from that public deck. Leaving a public deck without adding it writes nothing.

## UI

`src/ui/theme.ts` builds a light stylesheet and a dark stylesheet once. `useAppStyles()` returns one of them from the device scheme. `usePalette()` is the raw colors, used for placeholders and the switch track. `useStackScreenOptions()` paints the navigation header with the same background.

`Button` takes that stylesheet as a prop. Kinds are `primary`, `secondary`, and `danger`. Library rows and deck cards are memoized and receive the same object.

The library and the deck editor use FlashList. On the deck screen the header holds the editors, and the list data is only the card previews.

`app.json` names the app Folio, sets the URL scheme `folio`, locks portrait, and turns on typed routes and the React compiler. Plugins are expo-router, the splash screen, expo-sqlite, and expo-sharing.

## Tests

`src/domain/practice.test.ts` covers matching, an empty response, a same-field recipe, the spelling mask, and field add, move, remove, and recipe repair.

`src/domain/export.test.ts` covers the Folio round trip, a version 1 Folio file, Anki flattening, the Quizlet card, CSV quoting, Markdown, and filenames.

`vitest.config.ts` limits the run to those files so Expo modules stay unloaded. A change in `src/domain` belongs with a change in the test beside it. A change in SQL or a screen stays green here either way, so that path still needs a pass in the app.

## Template leftovers

`src/global.css` is not imported. Fonts and colors come from `src/ui/theme.ts`.

`assets/images` still has Expo template art (badges, tab icons, the tutorial image). `app.json` uses `icon.png`, the Android adaptive images, `favicon.png`, and `splash-icon.png`.
