// Single-row local profile for Home strip + Settings. Streak stays placeholder until practice days land.

import { getDatabase } from './client';

export type Profile = {
  name: string;
  avatarUri: string | null;
  /** Null = quiet “Streak soon”; number is a local stand-in until real streak exists. */
  streakDays: number | null;
};

const FALLBACK: Profile = {
  name: 'Ka Wing',
  avatarUri: null,
  streakDays: 3,
};

export function getProfile(): Profile {
  const row = getDatabase().getFirstSync<{
    name: string;
    avatar_uri: string | null;
    streak_days: number | null;
  }>('SELECT name, avatar_uri, streak_days FROM profile WHERE id = 1');
  if (!row) {
    return { ...FALLBACK };
  }
  return {
    name: row.name.trim() || FALLBACK.name,
    avatarUri: row.avatar_uri,
    streakDays: row.streak_days,
  };
}

export function updateProfileName(name: string): Profile {
  const trimmed = name.trim() || FALLBACK.name;
  const db = getDatabase();
  ensureProfileRow(db);
  db.runSync('UPDATE profile SET name = ? WHERE id = 1', trimmed);
  return getProfile();
}

export function updateProfileAvatar(avatarUri: string | null): Profile {
  const db = getDatabase();
  ensureProfileRow(db);
  db.runSync('UPDATE profile SET avatar_uri = ? WHERE id = 1', avatarUri);
  return getProfile();
}

function ensureProfileRow(db: ReturnType<typeof getDatabase>) {
  db.runSync(
    `INSERT OR IGNORE INTO profile (id, name, avatar_uri, streak_days) VALUES (1, ?, NULL, ?)`,
    FALLBACK.name,
    FALLBACK.streakDays,
  );
}
