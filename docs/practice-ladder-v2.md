# Practice ladder v2 — plan

Status: **planned** (branch `feature/practice-ladder-v2`). Builds on the shipped carousel + `cards.rung` model.

## Goals

Align rungs with learner-facing levels and interaction, without changing the session chrome (progress bar, Skip / Hint / Check→Next, no flip-to-answer).

| UI level | Stored rung | Scaffold | Promotion |
| --- | --- | --- | --- |
| Level 1 · chips | `1` | Multiple choice (four same-deck answers, length-ranked distractors) | Unchanged |
| Level 2 · tiles | `2` | Multi-blank sentence; **drag** words from bank into blanks (tap-to-place today is interim) | Unchanged rules |
| Level 3 · type | `3` | **Single-word** type-in, inline with the prompt row | Unchanged |
| Level 5 · type | `4` | **Multi-word / phrase** type-in, inline; Return does **not** Check | New rung |

Display label for rung `4` is **Level 5** in the UI (gap is intentional so “level 5” matches product language).

## Data shape

- Extend `Rung` to `1 | 2 | 3 | 4` in [`src/domain/types.ts`](../src/domain/types.ts). SQLite column stays `INTEGER`; migration `5 → 6` only if we need to remap existing rung-3 cards (today rung 3 = type; after v2 rung 3 = single-word type, rung 4 = phrase type).
- **Migration policy:** Cards at rung `3` with a multi-token answer bump to rung `4`; single-token answers stay at `3`. Cards at rung `2` unchanged.
- `nextRung`: cap promotion at `4`; demotion floor at `1`.
- `scaffoldFor`: rung `3` → type only when `tokensOf(answer).length === 1`, else fall through to rung `4` scaffold (or demote stored rung on read). Rung `4` → multi-word type. Spelling mode: treat as rung `4` when answer has multiple tokens, else rung `3`.

## UI / interaction

### Level 2 drag

- Replace tap bank → next blank with `Gesture.Pan` (or `Draggable` pattern) from bank chip to blank slot; keep tap-to-return placed word to bank.
- Bank + blanks layout stays on the card under the prompt (tiles comp).

### Inline type (levels 3 and 5)

- **Not** a full-width field under the definition block.
- Layout: prompt line, then a row `Answer · [TextInput]` (or undetectable inline input beside a “Response” label) so typing feels adjacent to the card copy.
- Level 3: single-line input; keyboard **Return** submits Check (when not yet scored).
- Level 5: `multiline` or single line with spaces; **no** `onSubmitEditing` → Check.

### Hint on type

- Use [`typeHintLabel`](../src/domain/practice.ts) (word count + first letter + `_` per remaining character). Already on v1 branch for all type rungs until v2 splits single vs multi.

### Check FAB after score

- Green + `arrow.right` + label **Next** on right; red + arrow on wrong; tap Next advances (done on current branch).

## Domain / tests

- Update [`src/domain/ladder.ts`](../src/domain/ladder.ts) and [`src/domain/practice.test.ts`](../src/domain/practice.test.ts) for four rungs, fallbacks, and `typeHintLabel` on phrases.
- Session screen: branch scaffold render on rung + token count; wire drag handler component `SessionTileBank` (new file under `src/ui/` or `src/app/deck/[id]/`).

## Out of scope

- SRS, cloze generation, new attempt fields.
- Preview / card edit changes.
- Renumbering DB to literal rung `5` (use rung `4` + “Level 5” label).

## Suggested implementation order

1. Types + migration + `nextRung` / `scaffoldFor` for four rungs.
2. Session: split type UI (single vs multi, Enter behavior).
3. Inline type layout.
4. Drag-and-drop tiles (largest UI piece).
5. Manual pass on HKDSE seed: headwords (L1→L3), phrases in sense field if any (L5).

## Branch workflow

- **`feature/practice-ladder-session`:** carousel, rungs 1–3, progress bar, hint label, Check→Next FAB (current PR).
- **`feature/practice-ladder-v2`:** branched from updated session branch; implements this doc only.