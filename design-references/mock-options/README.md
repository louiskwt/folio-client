# UI mock options (build guides)

## Fields — locked: **A + B**

| ID | File | Role |
| --- | --- | --- |
| **A** | `fields/A-collapsed.jpg` | Default hub: collapsed summary |
| **B** | `fields/B-inline-front.jpg`, `B-inline-back.jpg` | Inline expand with Front \| Back tabs |

**C** (`fields/C-sheet-front.jpg`) kept as rejected alternate (sheet).

Shared rules:
- Front \| Back tabs
- Text type for now
- Quiet reorder (no Up/Down/Remove text wall)
- Implemented in `src/ui/deck-fields-panel.tsx`

## Build guides

| File | Intent |
| --- | --- |
| `guides/search-discovery-empty.jpg` | Empty discovery + seed chips only (shipped on Search tab) |
| `guides/home-with-profile.jpg` | Profile strip above private masonry; Settings edits name/avatar |
