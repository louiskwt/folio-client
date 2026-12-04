// Single connection to folio.db. getDatabase() opens it on first use; the root layout calls that before hiding the splash.
//
// user_version starts at 0. A new file is created at version 2 (decks and cards).
// A version 1 file (pieces and rows) is renamed in place. After version 2, migrate() returns,
// so editing SCHEMA leaves an existing file untouched. A later column or table needs its own version branch.
// foreign_keys is on, and these tables declare none. src/db/decks.ts deletes child rows itself.
// cards."values" is a JSON object of field name to string. values is quoted because it is a SQL keyword.

import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS decks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'private',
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
  "values" TEXT NOT NULL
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
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS attempts_card_created ON attempts (card_id, created_at);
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

function migrate(db: SQLiteDatabase) {
  db.execSync('PRAGMA foreign_keys = ON;');
  db.execSync('PRAGMA journal_mode = WAL;');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version < 1) {
    db.execSync(SCHEMA);
    db.execSync('PRAGMA user_version = 2;');
    return;
  }
  if (version < 2) {
    db.execSync(MIGRATION_V2);
    db.execSync('PRAGMA user_version = 2;');
  }
}

export function getDatabase(): SQLiteDatabase {
  if (!database) {
    database = openDatabaseSync('folio.db');
    migrate(database);
  }
  return database;
}
