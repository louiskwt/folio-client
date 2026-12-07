# Shape brief — Practice session

Status: **confirmed** (owner plan lock, 2026-03-26). Direction contract below; comps under `planned-mocks/session-*.jpg`.

Visitor mode: **Operate**.

## 1. Job and audience

Learner opens Practice from a deck for a short, focused recall loop on phone. They need one card at a time, clear progress through a finite set, and a way to check an answer without fighting gestures.

## 2. Outcome and proof

- Walk a **finite** ordered list of cards (start → end); no aimless infinite stack.
- Produce an answer on the card (scaffold ladder), then **Check**; **Hint** soft-helps; **Skip** advances without credit.
- **Swipe advances only** (never scores). Tap flips front/back (peek), same ritual as Preview.
- Product truth: recipe prompt/answer still drives faces; ladder rungs are how hard the blank is asked.

## 3. Selected direction

- **Visual authority:** Established Folio world (`DESIGN.md`). Preview portrait card (`card-flip-front/back.jpg`) is the structural parent. Dating/study apps lend **motion grammar only** (under-card FABs, finite `n / total`), not light gamification chrome.
- **Structural thesis:** Session = **live practice on the preview card** + FAB row in the empty band under the card + horizontal carousel through SessionPlan order.
- **Focal moment:** Tall portrait card with scaffold UI on the front; Skip / Hint / Check below.
- **Implementation consequence (later eng):** Restructure `session.tsx` chrome only after comps lock; ladder + scheduler on a follow-on branch.

## 4. Scope and boundaries

**In scope (this design branch):**

- Session chrome comps (front type-in, back, FAB row, end)
- Ladder rung comps (chips, tiles, type-in)
- PRODUCT.md practice grammar
- Mobbin structure references

**Out of scope / anti-goals:**

- Mastery tables, cloze generators, distractor pickers, SRS
- Swipe-as-score; infinite discard stack
- Full-width green Check bar as the only action
- Duolingo-style light gamification chrome
- Changing Preview or card-edit comps

## 5. States and ranges

- Progress: `1 / N` … `N / N`; empty plan; end-of-session.
- Front: chips (short), tiles (phrase), type-in (advanced); optional Hint applied.
- Back: full answer face after flip.
- Feedback after Check stays on-card or under FABs; advance still via swipe or Skip.

## 6. Interaction and layout

```text
[ back ]     Session · 3 / 41
┌─────────────────────────────────────┐
│  Front                              │
│  prompt / scaffold UI               │
│  (chips | tiles | type-in)          │
│  Tap to flip                        │
└─────────────────────────────────────┘
        (X)     (hint)     (check)
```

- Skip (X) = advance without credit; Hint = soft help; Check = score current attempt.
- Check does **not** auto-advance in comps (judgment ≠ motion).
- Last card → end state with Done; no further swipe.

## 7. Constraints

Expo RN; iOS authority; portrait; safe areas; 44pt targets; keep edge-swipe-back on stack; Bricolage + dark Folio tokens; deck/card vocabulary.

## Direction contract

**THESIS:** Practice is a finite carousel of portrait study cards with judgment in under-card FABs—not a dating discard stack and not a dense form.

**OWN-WORLD:** Black ground `#000`, card surface `#16181c`, secondary `#8b98a5`, lavender accent `#c4c8ff` for primary Check; Bricolage; modest 16 radius; circular FABs under the card.

**STORY:** Learner sees one prompt, answers at the current ladder rung, checks, then swipes or skips to the next card until the session ends.

**FIRST VIEWPORT:** Stack header with back + `Session · n / N`; one tall 3:4 card centered; FAB row Skip / Hint / Check beneath; home indicator clear.

**FORM:** Brief-pinned composition (owner plan); preview-card parent; signature move = under-card FAB triad on a finite carousel.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

Approved comps: `design-references/planned-mocks/session-*.jpg` (see INDEX).
