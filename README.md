# Folio

Folio is an offline study app. A **piece** is a private table of rows on this phone. Each piece names its columns, chooses which column is the prompt and which is the answer, and can be practiced or exported. Studying and export stay on the device. The system share sheet is how a file leaves the phone.

The app lives on `feat/folio-beta`. `src/app` is the screens, `src/db` is SQLite, `src/domain` is the rules the tests cover.

## Run

```bash
npm install
npx expo start
npm test
```

`npm test` runs Vitest on `src/domain/**/*.test.ts` only. Screen behavior and SQL are checked by using the app.

`npm run reset-project` is leftover from the Expo template. It moves `src/` aside and replaces it with a blank app. Leave that script alone.

## Where a change goes

Screens load and save through `src/db/pieces.ts`. That module calls `src/domain` for decisions, then writes SQLite. `src/domain` imports nothing from React, Expo, or the database, which is why the tests can run it directly.

| Change | Start here | It connects to |
| --- | --- | --- |
| What counts as a right answer | `src/domain/practice.ts` | `session.tsx` records the verdict and shows the text |
| Field names, order, or what happens when one is removed | `src/domain/fields.ts` | `addPieceField`, `removePieceField`, `movePieceField`, `applyFields` in `src/db/pieces.ts` |
| A new export format, or the shape of an existing one | `src/domain/export.ts` (`buildExport`) | The `FORMATS` list in `src/app/piece/[id]/export.tsx`. Mime type and UTI ride along on `BuiltExport` |
| How the file is handed to the OS | `src/export/share.ts` | Contents are already a string by the time this runs |
| What is stored, or a new query | `src/db/client.ts` for the table, `src/db/pieces.ts` for the read and write | `src/domain/types.ts` when the in-memory `Piece` shape changes |
| A new screen | a file under `src/app` | the `Stack.Screen` in the layout that owns that route |
| Another bundled list | a `SeedList` beside `src/seeds/hkdse-writing.ts` | a button on `src/app/seeds.tsx`. `remixSeed` already accepts any seed |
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

Put a rule in `src/domain` when the answer should be testable without the phone. Put a write in `src/db/pieces.ts` when the database has to change. Put layout and copy in the route file.

## Routes

File paths under `src/app` are the routes. The root stack is `src/app/_layout.tsx`.

| Route | File | What it does |
| --- | --- | --- |
| `/` | `src/app/index.tsx` | Library. Lists pieces, creates a blank one, opens Seeds |
| `/seeds` | `src/app/seeds.tsx` | Shows the bundled list. Remix copies it and replaces this screen with the new piece |
| `/piece/[id]` | `src/app/piece/[id]/index.tsx` | Title, fields, recipe summary, review-misses switch, row previews, delete |
| `/piece/[id]/recipe` | `recipe.tsx` | Mode, prompt field, answer field. Each tap is saved immediately |
| `/piece/[id]/session` | `session.tsx` | Practice, one row at a time |
| `/piece/[id]/export` | `export.tsx` | Pick a format, preview the first lines, share |
| `/piece/[id]/row/[rowId]` | `row/[rowId].tsx` | Edit one row. The id `new` inserts |

`/piece/[id]` has its own stack in `src/app/piece/[id]/_layout.tsx`. The root layout hides its header for that path so these titles show.

`useLocalSearchParams` can return a string or a string array. Screens pass ids through `routeParam` in `src/ui/route-param.ts` before using them.

The library and the piece screen reload from SQLite inside `useFocusEffect`. Other screens load once in `useEffect`. There is no global store: the component holds the view model in `useState`, and a mutation calls `pieces.ts` and then reloads.

## The piece

The full record is `Piece` in `src/domain/types.ts`. Export, Folio JSON, and the domain tests use that type. Screens usually hold a smaller view from `src/db/pieces.ts`:

| Type | Used by | Contains |
| --- | --- | --- |
| `PieceSummary` | Library | id, title, row count, parent title, updated time |
| `PieceDetail` | Piece editor, recipe, row editor | fields, recipe, review flag, and a one-line preview per row |
| `SessionPlan` | Practice | recipe, review flag, ordered row ids |
| `StoredRow` | Practice and the row editor | one row's cells |
| `Piece` | Export | everything, including attempts |

A piece has:

- **fields** — ordered column names. A cell map is `Record<field name, string>`.
- **recipe** — `promptField`, `answerField`, and `mode` (`recall` or `spelling`).
- **rows** — id, position, cells. Order is `position`.
- **attempts** — an append-only log. A verdict is `right`, `wrong`, or `shown`.
- **reviewMisses** — when on, a session keeps rows whose newest attempt is `wrong`.
- **parent** — the seed id and title this piece was copied from, or null. Both are stored on the piece. Later edits to the seed module leave existing copies as they are.
- **visibility** — stored, and always `private` in this beta.

A blank piece from `createPiece` starts with fields `headword`, `sense`, `example` and a recall recipe that asks `sense` and checks `headword`. It has no rows.

`rowPreview` is the first field, in field order, that has text. The piece screen lists that string.

## Tables

`getDatabase()` in `src/db/client.ts` opens `folio.db` once. The root layout calls it before the splash hides, so the library can read synchronously on focus.

`PRAGMA user_version` is the schema version. The first open runs the `CREATE TABLE` script and sets the version to 1. After that, `migrate` returns. Changing the `SCHEMA` string leaves an existing file untouched. A new column or table needs its own version branch in `migrate` before that return. During development, reinstalling the app (or deleting the database) is what rebuilds a version-1 file.

Tables:

- `pieces` — one row per piece. The recipe is three columns (`recipe_prompt_field`, `recipe_answer_field`, `recipe_mode`). `review_misses` is 0 or 1. `parent_id` and `parent_title` are nullable.
- `fields` — primary key `(piece_id, name)`, plus `position`.
- `rows` — `cells` is a JSON object of field name to string.
- `attempts` — one row per Check or Show.

`PRAGMA foreign_keys` is on, and the tables declare no foreign keys. `deletePiece` and `deleteRow` remove the child rows themselves. Deleting a row also deletes its attempts and renumbers the remaining positions from 0.

Ids for pieces, rows, and attempts come from `createId` (`expo-crypto` UUID). The route param `new` is an insert sentinel in `saveRow`, and it is never stored.

## Practice

`session.tsx` loads a `SessionPlan`, then the row at the current index.

**Check** calls `checkResponse`. An empty draft is refused and nothing is written. A recipe whose prompt and answer are the same field is refused the same way. Otherwise both sides are trimmed and lowercased. A match is stored as `right`. Any other text is stored as `wrong`, and the screen shows the expected value.

**Show response** writes `shown` with whatever is in the box and displays the expected value. The comparison helper is not used.

**Next** advances without writing. On the last row the button leaves the session.

Spelling draws `spellingMask` above the field: a middle dot per character, spaces kept. The match rule is the same one recall uses.

`getSessionPlan` applies the misses filter in SQL. For each row it takes the newest attempt (`created_at`, then `rowid`) and keeps the row when that verdict is exactly `wrong`. A row with no attempts stays out. A later `shown` or `right` becomes the newest attempt, so the row leaves the misses list until something records `wrong` again.

Practice is enabled on the piece screen when `recipeIsPracticable` is true (prompt and answer are different and non-empty) and the piece has at least one row. `saveRecipe` will still store a same-field recipe; the screen then turns Practice off and explains why.

## Fields

`validateFieldName` requires a letter first, then letters, digits, and spaces, and rejects a name that matches an existing field case-insensitively. `removeField` keeps at least one field.

`applyFields` is the write path after add, remove, or reorder:

1. Replace the `fields` rows.
2. Rewrite every row's JSON so the keys are exactly the current names. A new field is stored as `""`. A removed field's text is dropped.
3. If the recipe named a field that is gone, `recipeForFields` points the prompt at the first field and the answer at the next different one (or the same one, when a single field remains).

The row editor uses a multiline input when the field name is `example`. Every other field is a single line. That check is in `row/[rowId].tsx`.

The title input is local state and is written on end editing. A blank title is stored as `Untitled piece`.

## Export

`buildExport(piece, format)` returns the filename, mime type, UTI, and the string. The export screen builds it for the preview and again when sharing. `shareExport` writes `Paths.cache / filename` (replacing a file of the same name) and calls `Sharing.shareAsync`.

| Format | File | Contents |
| --- | --- | --- |
| `folio` | `<slug>.folio.json` | Version-1 Folio file: recipe, parent, attempts, and cells limited to the current fields. Newlines inside a cell stay |
| `markdown` | `<slug>.md` | Title, remix line, recipe line, one section per row. The heading is the first field, or `Row N` |
| `csv` | `<slug>.csv` | Header plus one record per row. Comma, quote, and newline are quoted |
| `anki` | `<slug>.anki.txt` | `#separator:Tab`, `#html:false`, `#columns:<fields>`, then one tab-separated line per row. Tabs and newlines inside a cell become spaces |
| `quizlet` | `<slug>.quizlet.txt` | Prompt field, tab, then the answer and the other fields joined with ` — `. Same flattening as Anki |

The filename slug is `exportBaseName`: lowercased, accents stripped, non-alphanumerics become hyphens. An empty slug becomes `piece`.

`parseFolioJson` reads a Folio file back into a `Piece`. Row order becomes `position`. `createdAt` and `updatedAt` come back as 0. The round trip is tested. No route calls the parser yet. An import screen would read a file, call `parseFolioJson`, and need a new insert function in `src/db/pieces.ts` (the current writers create a blank piece or copy a seed).

## Seeds

A `SeedList` (`src/seeds/types.ts`) is id, title, summary, disclaimer, fields, recipe, and rows of cells. It is a module, not a database row.

`hkdseWritingSeed` is the only list: 40 rows, fields `headword`, `part of speech`, `sense`, `pattern`, `example`, `paper`, recall from `sense` to `headword`.

`remixSeed` inserts a new piece, copies the seed id and title into `parent_id` and `parent_title`, copies fields and rows under new ids, and returns the piece id. Attempts are not part of a seed. Leaving the Seeds screen without remixing writes nothing.

## UI

`src/ui/theme.ts` builds a light stylesheet and a dark stylesheet once. `useAppStyles()` returns one of them from the device scheme. `usePalette()` is the raw colors, used for placeholders and the switch track. `useStackScreenOptions()` paints the navigation header with the same background.

`Button` takes that stylesheet as a prop. Kinds are `primary`, `secondary`, and `danger`. Library rows and piece rows are memoized and receive the same object.

The library and the piece editor use FlashList. On the piece screen the header holds the editors, and the list data is only the row previews.

`app.json` names the app Folio, sets the URL scheme `folio`, locks portrait, and turns on typed routes and the React compiler. Plugins are expo-router, the splash screen, expo-sqlite, and expo-sharing.

## Tests

`src/domain/practice.test.ts` covers matching, an empty response, a same-field recipe, the spelling mask, and field add, move, remove, and recipe repair.

`src/domain/export.test.ts` covers the Folio round trip, Anki flattening, the Quizlet card, CSV quoting, Markdown, and filenames.

`vitest.config.ts` limits the run to those files so Expo modules stay unloaded. A change in `src/domain` belongs with a change in the test beside it. A change in SQL or a screen stays green here either way, so that path still needs a pass in the app.

## Template leftovers

`src/global.css` is not imported. Fonts and colors come from `src/ui/theme.ts`.

`assets/images` still has Expo template art (badges, tab icons, the tutorial image). `app.json` uses `icon.png`, the Android adaptive images, `favicon.png`, and `splash-icon.png`.
