# UI mock options (build guides)

Branch purpose: narrow Fields UX before coding; also ship Search + Home guides.

## Fields — pick one expand pattern

Collapsed hub state is shared (**A**). Choose how Fields opens:

| ID | File | Pattern | Tradeoff |
| --- | --- | --- | --- |
| **A** | `fields/A-collapsed.jpg` | Summary row only | Default hub: `Front · Heading / Back · Heading` |
| **B** | `fields/B-inline-front.jpg`, `B-inline-back.jpg` | Expand **inline** on deck hub with Front \| Back tabs | Stays in context; hub gets longer |
| **C** | `fields/C-sheet-front.jpg` | Open **Card layout** sheet | Focused editor; one extra step |

Shared rules for B or C:
- Front \| Back tabs
- Default slots: **Heading**, **Body**
- Drag handles to reorder
- Type chip = **Text** for now
- No Up / Down / Remove link clutter

**Recommendation:** **A + B** (collapsed summary, inline expand) — matches “toggle section” language and keeps layout next to title/recipe. Prefer **C** if the hub feels too tall once Practice/Export/cards are on screen.

## Build guides (locked earlier)

| File | Intent |
| --- | --- |
| `guides/search-discovery-empty.jpg` | Empty discovery + seed chips only |
| `guides/home-with-profile.jpg` | Profile strip above private masonry; no settings FAB |
