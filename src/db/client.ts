// Single connection to folio.db. prepareDatabase() opens it once; the root layout awaits that before hiding the splash.
// getDatabase() returns that connection so a screen can read it synchronously on focus.
// Web uses sql.js + IndexedDB (open-database.web.ts). Native uses expo-sqlite.
//
// user_version starts at 0. A new file is created at version 9 (theme seed install ledger).
// A version 1 file (pieces and rows) is renamed in place. Version 2→3 cover_uri; 3→4 profile; 4→5 rung and assisted; 5→6 phrase rung remap; 6→7 launch schedule; 7→8 reminder prefs; 8→9 installed_seeds.
// Editing SCHEMA alone does not touch an existing file; each later column needs its own version branch.
// foreign_keys is on, and these tables declare none. src/db/decks.ts deletes child rows itself.
// cards."values" is a JSON object of field name to string. values is quoted because it is a SQL keyword.

import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { answerIsPhrase } from '@/domain/ladder';
import { cardIsMastered, initialMemory } from '@/domain/schedule';
import type { Rung, Verdict } from '@/domain/types';

import { createId } from './ids';
import { openFolioDatabase } from './open-database';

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
  both_sides INTEGER NOT NULL DEFAULT 0,
  cover_tone TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS fields (
  deck_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  tested INTEGER NOT NULL DEFAULT 1,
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
CREATE INDEX IF NOT EXISTS attempts_created ON attempts (created_at);

CREATE TABLE IF NOT EXISTS recall_targets (
  id TEXT PRIMARY KEY NOT NULL,
  deck_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  prompt_field TEXT NOT NULL,
  answer_field TEXT NOT NULL,
  span TEXT NOT NULL DEFAULT '',
  due INTEGER NOT NULL,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  scheduled_days INTEGER NOT NULL,
  learning_steps INTEGER NOT NULL,
  reps INTEGER NOT NULL,
  lapses INTEGER NOT NULL,
  state INTEGER NOT NULL,
  last_review INTEGER,
  suspended INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX IF NOT EXISTS recall_targets_key ON recall_targets (card_id, prompt_field, answer_field, span);
CREATE INDEX IF NOT EXISTS recall_targets_due ON recall_targets (deck_id, state, due);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS tags_name ON tags (name COLLATE NOCASE);

CREATE TABLE IF NOT EXISTS card_tags (
  card_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  PRIMARY KEY (card_id, tag_id)
);

CREATE INDEX IF NOT EXISTS card_tags_tag ON card_tags (tag_id);

CREATE TABLE IF NOT EXISTS reflections (
  id TEXT PRIMARY KEY NOT NULL,
  deck_id TEXT,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  name TEXT NOT NULL,
  avatar_uri TEXT,
  streak_days INTEGER,
  study_hour_minutes INTEGER NOT NULL DEFAULT 480,
  reminders_enabled INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS installed_seeds (
  parent_id TEXT PRIMARY KEY NOT NULL,
  installed_at INTEGER NOT NULL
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

// Screens keep calling getDatabase() synchronously after the root layout awaits prepareDatabase().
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
  const db = (await openFolioDatabase()) as SQLiteDatabase;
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
    db.execSync('PRAGMA user_version = 9;');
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
  if (version < 7) {
    migrateLaunch(db);
    db.execSync('PRAGMA user_version = 7;');
  }
  if (version < 8) {
    db.execSync('ALTER TABLE profile ADD COLUMN study_hour_minutes INTEGER NOT NULL DEFAULT 480;');
    db.execSync('ALTER TABLE profile ADD COLUMN reminders_enabled INTEGER NOT NULL DEFAULT 0;');
    db.execSync('PRAGMA user_version = 8;');
  }
  if (version < 9) {
    db.execSync(`
CREATE TABLE IF NOT EXISTS installed_seeds (
  parent_id TEXT PRIMARY KEY NOT NULL,
  installed_at INTEGER NOT NULL
);
`);
    db.execSync('PRAGMA user_version = 9;');
  }
}

function migrateLaunch(db: SQLiteDatabase) {
  db.execSync('ALTER TABLE decks ADD COLUMN both_sides INTEGER NOT NULL DEFAULT 0;');
  db.execSync('ALTER TABLE decks ADD COLUMN cover_tone TEXT;');
  db.execSync('ALTER TABLE fields ADD COLUMN tested INTEGER NOT NULL DEFAULT 1;');
  db.execSync(`
CREATE TABLE IF NOT EXISTS recall_targets (
  id TEXT PRIMARY KEY NOT NULL,
  deck_id TEXT NOT NULL,
  card_id TEXT NOT NULL,
  prompt_field TEXT NOT NULL,
  answer_field TEXT NOT NULL,
  span TEXT NOT NULL DEFAULT '',
  due INTEGER NOT NULL,
  stability REAL NOT NULL,
  difficulty REAL NOT NULL,
  scheduled_days INTEGER NOT NULL,
  learning_steps INTEGER NOT NULL,
  reps INTEGER NOT NULL,
  lapses INTEGER NOT NULL,
  state INTEGER NOT NULL,
  last_review INTEGER,
  suspended INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS recall_targets_key ON recall_targets (card_id, prompt_field, answer_field, span);
CREATE INDEX IF NOT EXISTS recall_targets_due ON recall_targets (deck_id, state, due);
CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS tags_name ON tags (name COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS card_tags (
  card_id TEXT NOT NULL,
  tag_id TEXT NOT NULL,
  PRIMARY KEY (card_id, tag_id)
);
CREATE INDEX IF NOT EXISTS card_tags_tag ON card_tags (tag_id);
CREATE TABLE IF NOT EXISTS reflections (
  id TEXT PRIMARY KEY NOT NULL,
  deck_id TEXT,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_created ON attempts (created_at);
`);
  const fieldRows =
    db.getAllSync<{ deck_id: string; name: string; prompt: string; answer: string }>(
      `SELECT f.deck_id, f.name, d.recipe_prompt_field AS prompt, d.recipe_answer_field AS answer
       FROM fields f
       INNER JOIN decks d ON d.id = f.deck_id`,
    ) ?? [];
  for (const field of fieldRows) {
    if (field.name !== field.prompt && field.name !== field.answer) {
      db.runSync('UPDATE fields SET tested = 0 WHERE deck_id = ? AND name = ?', field.deck_id, field.name);
    }
  }
  const now = Date.now();
  const cards =
    db.getAllSync<{
      id: string;
      deck_id: string;
      rung: number;
      prompt: string;
      answer: string;
      verdict: string | null;
    }>(
      `SELECT c.id, c.deck_id, c.rung, d.recipe_prompt_field AS prompt, d.recipe_answer_field AS answer,
              (
                SELECT a.verdict FROM attempts a
                WHERE a.card_id = c.id
                ORDER BY a.created_at DESC, a.rowid DESC
                LIMIT 1
              ) AS verdict
       FROM cards c
       INNER JOIN decks d ON d.id = c.deck_id`,
    ) ?? [];
  for (const card of cards) {
    if (!card.prompt || !card.answer || card.prompt === card.answer) {
      continue;
    }
    const rung: Rung = card.rung === 2 || card.rung === 3 || card.rung === 4 ? card.rung : 1;
    const verdict: Verdict | null =
      card.verdict === 'right' || card.verdict === 'wrong' || card.verdict === 'shown' ? card.verdict : null;
    const memory = initialMemory(cardIsMastered(rung, verdict), now);
    db.runSync(
      `INSERT INTO recall_targets (
         id, deck_id, card_id, prompt_field, answer_field, span,
         due, stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, last_review, suspended
       ) VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      createId(),
      card.deck_id,
      card.id,
      card.prompt,
      card.answer,
      memory.due,
      memory.stability,
      memory.difficulty,
      memory.scheduledDays,
      memory.learningSteps,
      memory.reps,
      memory.lapses,
      memory.state,
      memory.lastReview,
    );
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
    if (Platform.OS === 'web') {
      throw new Error('Folio database is not ready');
    }
    database = openDatabaseSync('folio.db');
    migrate(database);
  }
  return database;
}
