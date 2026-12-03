import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS pieces (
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
  piece_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (piece_id, name)
);

CREATE TABLE IF NOT EXISTS rows (
  id TEXT PRIMARY KEY NOT NULL,
  piece_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  cells TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS rows_piece_position ON rows (piece_id, position);

CREATE TABLE IF NOT EXISTS attempts (
  id TEXT PRIMARY KEY NOT NULL,
  piece_id TEXT NOT NULL,
  row_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  prompt_field TEXT NOT NULL,
  answer_field TEXT NOT NULL,
  response TEXT NOT NULL,
  verdict TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS attempts_row_created ON attempts (row_id, created_at);
`;

let database: SQLiteDatabase | null = null;
let opening: Promise<SQLiteDatabase> | null = null;

function migrate(db: SQLiteDatabase) {
  db.execSync('PRAGMA foreign_keys = ON;');
  db.execSync('PRAGMA journal_mode = WAL;');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version >= 1) {
    return;
  }
  db.execSync(SCHEMA);
  db.execSync('PRAGMA user_version = 1;');
}

export function prepareDatabase(): Promise<SQLiteDatabase> {
  if (database) {
    return Promise.resolve(database);
  }
  if (!opening) {
    opening = openDatabaseAsync('folio.db')
      .then((db) => {
        migrate(db);
        database = db;
        return db;
      })
      .catch((error: unknown) => {
        opening = null;
        throw error;
      });
  }
  return opening;
}

export function getDatabase(): SQLiteDatabase {
  if (!database) {
    throw new Error('The library is still opening.');
  }
  return database;
}
