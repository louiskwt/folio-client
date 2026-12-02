import type { SQLiteDatabase } from 'expo-sqlite';

import {
  addField,
  cellsForFields,
  DEFAULT_FIELDS,
  DEFAULT_RECIPE,
  moveField,
  recipeForFields,
  removeField,
  rowPreview,
  type Attempt,
  type Mode,
  type Piece,
  type PieceRow,
  type Recipe,
  type Verdict,
} from '@/domain';
import type { SeedList } from '@/seeds/types';

import { getDatabase } from './client';
import { createId } from './ids';

export type PieceSummary = {
  id: string;
  title: string;
  rowCount: number;
  parentTitle: string | null;
  updatedAt: number;
};

export type PieceDetail = {
  id: string;
  title: string;
  parentTitle: string | null;
  fields: string[];
  recipe: Recipe;
  reviewMisses: boolean;
  rows: { id: string; preview: string }[];
};

export type SessionPlan = {
  title: string;
  recipe: Recipe;
  reviewMisses: boolean;
  rowIds: string[];
};

export type StoredRow = {
  id: string;
  cells: Record<string, string>;
};

type PieceRecord = {
  id: string;
  title: string;
  parent_id: string | null;
  parent_title: string | null;
  recipe_prompt_field: string;
  recipe_answer_field: string;
  recipe_mode: string;
  review_misses: number;
  created_at: number;
  updated_at: number;
};

function asMode(value: string): Mode {
  return value === 'spelling' ? 'spelling' : 'recall';
}

function asVerdict(value: string): Verdict {
  if (value === 'right' || value === 'wrong' || value === 'shown') {
    return value;
  }
  return 'shown';
}

function recipeFrom(record: PieceRecord): Recipe {
  return {
    promptField: record.recipe_prompt_field,
    answerField: record.recipe_answer_field,
    mode: asMode(record.recipe_mode),
  };
}

function parseCells(raw: string): Record<string, string> {
  const value = JSON.parse(raw) as unknown;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  const cells: Record<string, string> = {};
  for (const [key, cell] of Object.entries(value)) {
    cells[key] = typeof cell === 'string' ? cell : '';
  }
  return cells;
}

function getFields(db: SQLiteDatabase, pieceId: string): string[] {
  return db
    .getAllSync<{ name: string }>('SELECT name FROM fields WHERE piece_id = ? ORDER BY position ASC', pieceId)
    .map((row) => row.name);
}

function readPieceRecord(db: SQLiteDatabase, id: string): PieceRecord | null {
  return db.getFirstSync<PieceRecord>(
    `SELECT id, title, parent_id, parent_title, recipe_prompt_field, recipe_answer_field, recipe_mode,
            review_misses, created_at, updated_at
     FROM pieces WHERE id = ?`,
    id,
  );
}

function readRows(db: SQLiteDatabase, pieceId: string): PieceRow[] {
  return db
    .getAllSync<{ id: string; position: number; cells: string }>(
      'SELECT id, position, cells FROM rows WHERE piece_id = ? ORDER BY position ASC',
      pieceId,
    )
    .map((row) => ({
      id: row.id,
      position: row.position,
      cells: parseCells(row.cells),
    }));
}

function touch(db: SQLiteDatabase, pieceId: string) {
  db.runSync('UPDATE pieces SET updated_at = ? WHERE id = ?', Date.now(), pieceId);
}

function replaceFields(db: SQLiteDatabase, pieceId: string, fields: readonly string[]) {
  db.runSync('DELETE FROM fields WHERE piece_id = ?', pieceId);
  fields.forEach((name, position) => {
    db.runSync('INSERT INTO fields (piece_id, position, name) VALUES (?, ?, ?)', pieceId, position, name);
  });
}

function writeCells(db: SQLiteDatabase, rows: PieceRow[], fields: readonly string[]) {
  for (const row of rows) {
    db.runSync('UPDATE rows SET cells = ? WHERE id = ?', JSON.stringify(cellsForFields(row.cells, fields)), row.id);
  }
}

function applyFields(pieceId: string, fields: string[]): { ok: true } | { ok: false; error: string } {
  const db = getDatabase();
  const current = readPieceRecord(db, pieceId);
  if (!current) {
    return { ok: false, error: 'This piece is not on the phone.' };
  }
  const recipe = recipeForFields(fields, recipeFrom(current));
  const rows = readRows(db, pieceId);
  db.withTransactionSync(() => {
    replaceFields(db, pieceId, fields);
    writeCells(db, rows, fields);
    db.runSync(
      `UPDATE pieces
       SET recipe_prompt_field = ?, recipe_answer_field = ?, updated_at = ?
       WHERE id = ?`,
      recipe.promptField,
      recipe.answerField,
      Date.now(),
      pieceId,
    );
  });
  return { ok: true };
}

export function listPieces(): PieceSummary[] {
  return getDatabase()
    .getAllSync<{
      id: string;
      title: string;
      parent_title: string | null;
      updated_at: number;
      row_count: number;
    }>(
      `SELECT p.id, p.title, p.parent_title, p.updated_at, COUNT(r.id) AS row_count
       FROM pieces p
       LEFT JOIN rows r ON r.piece_id = p.id
       GROUP BY p.id
       ORDER BY p.updated_at DESC`,
    )
    .map((row) => ({
      id: row.id,
      title: row.title,
      rowCount: row.row_count,
      parentTitle: row.parent_title,
      updatedAt: row.updated_at,
    }));
}

export function createPiece(): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO pieces (
         id, title, visibility, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, created_at, updated_at
       ) VALUES (?, 'Untitled piece', 'private', NULL, NULL, ?, ?, ?, 0, ?, ?)`,
      id,
      DEFAULT_RECIPE.promptField,
      DEFAULT_RECIPE.answerField,
      DEFAULT_RECIPE.mode,
      now,
      now,
    );
    replaceFields(db, id, DEFAULT_FIELDS);
  });
  return id;
}

export function getPieceDetail(id: string): PieceDetail | null {
  const db = getDatabase();
  const record = readPieceRecord(db, id);
  if (!record) {
    return null;
  }
  const fields = getFields(db, id);
  const rows = readRows(db, id).map((row) => ({
    id: row.id,
    preview: rowPreview(row.cells, fields),
  }));
  return {
    id: record.id,
    title: record.title,
    parentTitle: record.parent_title,
    fields,
    recipe: recipeFrom(record),
    reviewMisses: record.review_misses === 1,
    rows,
  };
}

export function getExportPiece(id: string): Piece | null {
  const db = getDatabase();
  const record = readPieceRecord(db, id);
  if (!record) {
    return null;
  }
  const fields = getFields(db, id);
  const rows = readRows(db, id).map((row) => ({
    ...row,
    cells: cellsForFields(row.cells, fields),
  }));
  const attempts = db
    .getAllSync<{
      id: string;
      piece_id: string;
      row_id: string;
      mode: string;
      prompt_field: string;
      answer_field: string;
      response: string;
      verdict: string;
      created_at: number;
    }>(
      `SELECT id, piece_id, row_id, mode, prompt_field, answer_field, response, verdict, created_at
       FROM attempts WHERE piece_id = ? ORDER BY created_at ASC`,
      id,
    )
    .map(
      (attempt): Attempt => ({
        id: attempt.id,
        pieceId: attempt.piece_id,
        rowId: attempt.row_id,
        mode: asMode(attempt.mode),
        promptField: attempt.prompt_field,
        answerField: attempt.answer_field,
        response: attempt.response,
        verdict: asVerdict(attempt.verdict),
        createdAt: attempt.created_at,
      }),
    );
  return {
    id: record.id,
    title: record.title,
    visibility: 'private',
    parent: record.parent_id ? { id: record.parent_id, title: record.parent_title ?? '' } : null,
    fields,
    recipe: recipeFrom(record),
    reviewMisses: record.review_misses === 1,
    rows,
    attempts,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

export function updateTitle(pieceId: string, title: string) {
  const next = title.trim() || 'Untitled piece';
  getDatabase().runSync('UPDATE pieces SET title = ?, updated_at = ? WHERE id = ?', next, Date.now(), pieceId);
}

export function setReviewMisses(pieceId: string, enabled: boolean) {
  getDatabase().runSync(
    'UPDATE pieces SET review_misses = ?, updated_at = ? WHERE id = ?',
    enabled ? 1 : 0,
    Date.now(),
    pieceId,
  );
}

export function saveRecipe(pieceId: string, recipe: Recipe) {
  const db = getDatabase();
  const fields = getFields(db, pieceId);
  if (!fields.includes(recipe.promptField) || !fields.includes(recipe.answerField)) {
    return;
  }
  db.runSync(
    `UPDATE pieces
     SET recipe_prompt_field = ?, recipe_answer_field = ?, recipe_mode = ?, updated_at = ?
     WHERE id = ?`,
    recipe.promptField,
    recipe.answerField,
    recipe.mode,
    Date.now(),
    pieceId,
  );
}

export function addPieceField(pieceId: string, raw: string): { ok: true } | { ok: false; error: string } {
  const result = addField(getFields(getDatabase(), pieceId), raw);
  if (!result.ok) {
    return result;
  }
  return applyFields(pieceId, result.fields);
}

export function removePieceField(pieceId: string, name: string): { ok: true } | { ok: false; error: string } {
  const result = removeField(getFields(getDatabase(), pieceId), name);
  if (!result.ok) {
    return result;
  }
  return applyFields(pieceId, result.fields);
}

export function movePieceField(pieceId: string, name: string, direction: -1 | 1) {
  const fields = getFields(getDatabase(), pieceId);
  applyFields(pieceId, moveField(fields, name, direction));
}

export function saveRow(pieceId: string, rowId: string, cells: Record<string, string>) {
  const db = getDatabase();
  const fields = getFields(db, pieceId);
  const stored = JSON.stringify(cellsForFields(cells, fields));
  db.withTransactionSync(() => {
    if (rowId === 'new') {
      const position =
        db.getFirstSync<{ max_position: number | null }>(
          'SELECT MAX(position) AS max_position FROM rows WHERE piece_id = ?',
          pieceId,
        )?.max_position ?? -1;
      db.runSync(
        'INSERT INTO rows (id, piece_id, position, cells) VALUES (?, ?, ?, ?)',
        createId(),
        pieceId,
        position + 1,
        stored,
      );
    } else {
      db.runSync('UPDATE rows SET cells = ? WHERE id = ? AND piece_id = ?', stored, rowId, pieceId);
    }
    touch(db, pieceId);
  });
}

export function deleteRow(pieceId: string, rowId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM attempts WHERE row_id = ?', rowId);
    db.runSync('DELETE FROM rows WHERE id = ? AND piece_id = ?', rowId, pieceId);
    const remaining = db.getAllSync<{ id: string }>(
      'SELECT id FROM rows WHERE piece_id = ? ORDER BY position ASC',
      pieceId,
    );
    remaining.forEach((row, position) => {
      db.runSync('UPDATE rows SET position = ? WHERE id = ?', position, row.id);
    });
    touch(db, pieceId);
  });
}

export function deletePiece(pieceId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM attempts WHERE piece_id = ?', pieceId);
    db.runSync('DELETE FROM rows WHERE piece_id = ?', pieceId);
    db.runSync('DELETE FROM fields WHERE piece_id = ?', pieceId);
    db.runSync('DELETE FROM pieces WHERE id = ?', pieceId);
  });
}

export function getRow(rowId: string): StoredRow | null {
  const record = getDatabase().getFirstSync<{ id: string; cells: string }>(
    'SELECT id, cells FROM rows WHERE id = ?',
    rowId,
  );
  if (!record) {
    return null;
  }
  return { id: record.id, cells: parseCells(record.cells) };
}

export function getSessionPlan(pieceId: string): SessionPlan | null {
  const db = getDatabase();
  const record = readPieceRecord(db, pieceId);
  if (!record) {
    return null;
  }
  const reviewMisses = record.review_misses === 1;
  const rowIds = reviewMisses
    ? db
        .getAllSync<{ id: string }>(
          `SELECT r.id
           FROM rows r
           WHERE r.piece_id = ?
             AND (
               SELECT a.verdict FROM attempts a
               WHERE a.row_id = r.id
               ORDER BY a.created_at DESC, a.rowid DESC
               LIMIT 1
             ) = 'wrong'
           ORDER BY r.position ASC`,
          pieceId,
        )
        .map((row) => row.id)
    : db
        .getAllSync<{ id: string }>('SELECT id FROM rows WHERE piece_id = ? ORDER BY position ASC', pieceId)
        .map((row) => row.id);
  return {
    title: record.title,
    recipe: recipeFrom(record),
    reviewMisses,
    rowIds,
  };
}

export function recordAttempt(input: {
  pieceId: string;
  rowId: string;
  mode: Mode;
  promptField: string;
  answerField: string;
  response: string;
  verdict: Verdict;
}) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO attempts (
         id, piece_id, row_id, mode, prompt_field, answer_field, response, verdict, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      createId(),
      input.pieceId,
      input.rowId,
      input.mode,
      input.promptField,
      input.answerField,
      input.response,
      input.verdict,
      Date.now(),
    );
    touch(db, input.pieceId);
  });
}

export function remixSeed(seed: SeedList): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO pieces (
         id, title, visibility, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, created_at, updated_at
       ) VALUES (?, ?, 'private', ?, ?, ?, ?, ?, 0, ?, ?)`,
      id,
      seed.title,
      seed.id,
      seed.title,
      seed.recipe.promptField,
      seed.recipe.answerField,
      seed.recipe.mode,
      now,
      now,
    );
    replaceFields(db, id, seed.fields);
    seed.rows.forEach((row, position) => {
      db.runSync(
        'INSERT INTO rows (id, piece_id, position, cells) VALUES (?, ?, ?, ?)',
        createId(),
        id,
        position,
        JSON.stringify(cellsForFields(row.cells, seed.fields)),
      );
    });
  });
  return id;
}
