// Single connection to folio.db. prepareDatabase() opens it once; the root layout awaits that before hiding the splash.
// getDatabase() returns that connection so a screen can read it synchronously on focus.
//
// user_version starts at 0. A new file is created at version 6 (decks, cards, cover_uri, profile, rung).
// A version 1 file (pieces and rows) is renamed in place. Version 2→3 cover_uri; 3→4 profile; 4→5 rung and assisted; 5→6 phrase rung remap.
// Editing SCHEMA alone does not touch an existing file; each later column needs its own version branch.
// foreign_keys is on, and these tables declare none. src/db/decks.ts deletes child rows itself.
// cards."values" is a JSON object of field name to string. values is quoted because it is a SQL keyword.

import { openDatabaseAsync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { answerIsPhrase } from '@/domain/ladder';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private',
  cover_uri TEXT,
  parent_id TEXT,
  parent_title TEXT,
  recipe_prompt_field TEXT NOT NULL,
  recipe_answer_field TEXT NOT NULL,
  recipe_mode TEXT NOT NULL,
  review_misses INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fields (
  deck_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (deck_id, name)
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY NOT NULL,
  deck_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  "values" TEXT NOT NULL,
  rung INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS cards_deck_position ON cards (deck_id, position);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY NOT NULL,
  deck_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  prompt_field TEXT NOT NULL,
  answer_field TEXT NOT NULL,
  response TEXT NOT NULL,
  verdict TEXT NOT NULL,
  assisted INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS attempts_card_created ON attempts (card_id, created_at);

CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  avatar_uri TEXT,
  streak_days INTEGER
);
`;

const MIGRATION_V2 = `
ALTER TABLE pieces RENAME TO decks;
ALTER TABLE rows RENAME TO cards;
ALTER TABLE fields RENAME COLUMN piece_id TO deck_id;
ALTER TABLE cards RENAME COLUMN piece_id TO deck_id;
ALTER TABLE cards RENAME COLUMN cells TO "values";
ALTER TABLE attempts RENAME COLUMN piece_id TO deck_id;
ALTER TABLE attempts RENAME COLUMN row_id TO card_id;
DROP INDEX IF EXISTS rows_piece_position;
DROP INDEX IF EXISTS attempts_row_created;
CREATE INDEX IF NOT EXISTS cards_deck_position ON cards (deck_id, position);
CREATE INDEX IF NOT EXISTS attempts_card_created ON attempts (card_id, created_at);
`;

let database: SQLiteDatabase | null = null;
let opening: Promise<SQLiteDatabase> | null = null;

// The web worker is not ready on the first turn, and openDatabaseSync throws until it is.
// Screens keep calling getDatabase() synchronously. This opens once, on web through the async
// API the worker can finish, and later sync reads use that same connection.
export function prepareDatabase(): Promise<SQLiteDatabase> {
  if (database) return Promise.resolve(database);
  if (!opening) {
    opening = openAndMigrate().finally(() => {
      opening = null;
    });
  }
  return opening;
}

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = Platform.OS === 'web' ? await openDatabaseAsync('folio.db') : openDatabaseSync('folio.db');
  migrate(db);
  database = db;
  return db;
}

function migrate(db: SQLiteDatabase) {
  db.execSync('PRAGMA foreign_keys = ON;');
  db.execSync('PRAGMA journal_mode = WAL;');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version < 1) {
    db.execSync(SCHEMA);
    db.execSync(
      `INSERT OR IGNORE INTO profile (id, name, avatar_uri, streak_days) VALUES (1, 'Ka Wing', NULL, 3)`,
    );
    db.execSync('PRAGMA user_version = 6;');
    return;
  }
  if (version < 2) {
    db.execSync(MIGRATION_V2);
    db.execSync('PRAGMA user_version = 2;');
  }
  if (version < 3) {
    db.execSync('ALTER TABLE decks ADD COLUMN cover_uri TEXT;');
    db.execSync('PRAGMA user_version = 3;');
  }
  if (version < 4) {
    db.execSync(`
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  avatar_uri TEXT,
  streak_days INTEGER
);
`);
    db.execSync(
      `INSERT OR IGNORE INTO profile (id, name, avatar_uri, streak_days) VALUES (1, 'Ka Wing', NULL, 3)`,
    );
    db.execSync('PRAGMA user_version = 4;');
  }
  if (version < 5) {
    db.execSync('ALTER TABLE cards ADD COLUMN rung INTEGER NOT NULL DEFAULT 1;');
    db.execSync('ALTER TABLE attempts ADD COLUMN assisted INTEGER NOT NULL DEFAULT 0;');
    db.execSync('PRAGMA user_version = 5;');
  }
  if (version < 6) {
    migratePhraseRungs(db);
    db.execSync('PRAGMA user_version = 6;');
  }
}

function migratePhraseRungs(db: SQLiteDatabase) {
  const rows =
    db.getAllSync<{ id: string; deck_id: string; card_values: string; recipe_answer_field: string }>(
      `SELECT c.id, c.deck_id, c."values" AS card_values, d.recipe_answer_field
       FROM cards c
       INNER JOIN decks d ON d.id = c.deck_id
       WHERE c.rung = 3`,
    ) ?? [];
  for (const row of rows) {
    let values: Record<string, string>;
    try {
      values = JSON.parse(row.card_values) as Record<string, string>;
    } catch {
      continue;
    }
    const answer = values[row.recipe_answer_field] ?? '';
    if (!answerIsPhrase(answer)) {
      continue;
    }
    db.runSync('UPDATE cards SET rung = 4 WHERE id = ? AND deck_id = ?', row.id, row.deck_id);
  }
}

export function getDatabase(): SQLiteDatabase {
  if (!database) {
    database = openDatabaseSync('folio.db');
    migrate(database);
  }
  return database;
}
