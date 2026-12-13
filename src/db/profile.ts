// Single-row local profile for Home strip + Settings. Streak stays placeholder until practice days land.

import { DEFAULT_STUDY_HOUR_MINUTES } from '@/domain';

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

export type ReminderPrefs = {
  studyHourMinutes: number;
  enabled: boolean;
};

export function getReminderPrefs(): ReminderPrefs {
  const row = getDatabase().getFirstSync<{
    study_hour_minutes: number | null;
    reminders_enabled: number | null;
  }>('SELECT study_hour_minutes, reminders_enabled FROM profile WHERE id = 1');
  return {
    studyHourMinutes: row?.study_hour_minutes ?? DEFAULT_STUDY_HOUR_MINUTES,
    enabled: (row?.reminders_enabled ?? 0) === 1,
  };
}

export function setReminderPrefs(next: ReminderPrefs): ReminderPrefs {
  const db = getDatabase();
  ensureProfileRow(db);
  const minutes = ((Math.floor(next.studyHourMinutes) % 1440) + 1440) % 1440;
  db.runSync(
    'UPDATE profile SET study_hour_minutes = ?, reminders_enabled = ? WHERE id = 1',
    minutes,
    next.enabled ? 1 : 0,
  );
  return getReminderPrefs();
}

function ensureProfileRow(db: ReturnType<typeof getDatabase>) {
  db.runSync(
    `INSERT OR IGNORE INTO profile (id, name, avatar_uri, streak_days) VALUES (1, ?, NULL, ?)`,
    FALLBACK.name,
    FALLBACK.streakDays,
  );
}
