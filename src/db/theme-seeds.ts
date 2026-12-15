// Theme seeds belong in the private library on first launch. Deleting a copy does not bring it back.

import { edbThemeSeeds } from '@/seeds/edb';

import { getDatabase } from './client';
import { remixSeed } from './decks';

export function ensureThemeSeeds(): void {
  const db = getDatabase();
  const installed = new Set<string>();
  const installedRows = db.getAllSync<{ parent_id: string }>('SELECT parent_id FROM installed_seeds') ?? [];
  for (const row of installedRows) {
    installed.add(row.parent_id);
  }

  const owned = new Set<string>();
  const ownedRows =
    db.getAllSync<{ parent_id: string | null }>('SELECT parent_id FROM decks WHERE parent_id IS NOT NULL') ?? [];
  for (const row of ownedRows) {
    if (row.parent_id) owned.add(row.parent_id);
  }

  const now = Date.now();
  for (const seed of edbThemeSeeds) {
    if (installed.has(seed.id)) continue;
    try {
      if (!owned.has(seed.id)) {
        remixSeed(seed);
      }
      db.runSync('INSERT OR IGNORE INTO installed_seeds (parent_id, installed_at) VALUES (?, ?)', seed.id, now);
    } catch {
      // Leave unmarked so the next launch retries this theme.
    }
  }
}
