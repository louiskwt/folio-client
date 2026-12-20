// The API screens call for decks. Load here, decide with src/domain, write SQLite here.
// saveCard treats the card id "new" as an insert. That sentinel comes from the card route and is never stored.
// A full Deck (order plus a Map by id) is built in one pass for export. Screens ask for a smaller shape.

import type { SQLiteDatabase } from 'expo-sqlite';

import {
  addField,
  booleanChallenge,
  cardFlip,
  cardValuesError,
  asRung,
  DEFAULT_FIELDS,
  DEFAULT_RECIPE,
  moveExtraField,
  ratingFor,
  recipeForFields,
  removeField,
  renameField,
  renameValues,
  reorderExtraFields,
  selectDueTargets,
  valuesForFields,
  type Attempt,
  type Card,
  type CardTag,
  type CoverTone,
  type Deck,
  type MemoryState,
  type Mode,
  type RecallTarget,
  type Recipe,
  type Rung,
  type SessionKind,
  type Verdict,
  type Visibility,
} from '@/domain';
import type { SeedList } from '@/seeds/types';

import { getDatabase } from './client';
import { createId } from './ids';
import {
  deleteCardMemory,
  deleteDeckMemory,
  gradeTargetIn,
  renameTargetFields,
  syncDeckMemoryIn,
} from './memory';

export type DeckSummary = {
  id: string;
  title: string;
  cardCount: number;
  coverUri: string | null;
  coverTone: CoverTone | null;
  visibility: Visibility;
  parentId: string | null;
  parentTitle: string | null;
  updatedAt: number;
  practiceWaiting: number;
  reviewWaiting: number;
};

export type DeckDetail = {
  id: string;
  title: string;
  coverUri: string | null;
  visibility: Visibility;
  parentId: string | null;
  parentTitle: string | null;
  fields: string[];
  tested: Record<string, boolean>;
  recipe: Recipe;
  bothSides: boolean;
  coverTone: CoverTone | null;
  reviewMisses: boolean;
  cards: { id: string; preview: string; back: string }[];
};

export type CreateDeckInput = {
  title?: string;
  visibility?: Visibility;
  coverUri?: string | null;
  coverTone?: CoverTone | null;
};

export type SessionItem = {
  id: string;
  targetId: string;
  rung: Rung;
  values: Record<string, string>;
  promptField: string;
  answerField: string;
  span: string | null;
  promptText: string;
  answerText: string;
  form: 'scaffold' | 'boolean';
  statement: string;
  booleanExpected: boolean;
};

export type SessionPlan = {
  title: string;
  fields: string[];
  recipe: Recipe;
  kind: SessionKind;
  items: SessionItem[];
  /** Answer-field strings for every card in this deck. Distractors are chosen from here. */
  answerPool: string[];
  practiceWaiting: number;
  reviewWaiting: number;
  cardCount: number;
};

export type StoredCard = {
  id: string;
  values: Record<string, string>;
};

type DeckRecord = {
  id: string;
  title: string;
  visibility: string;
  cover_uri: string | null;
  parent_id: string | null;
  parent_title: string | null;
  recipe_prompt_field: string;
  recipe_answer_field: string;
  recipe_mode: string;
  review_misses: number;
  both_sides: number;
  cover_tone: string | null;
  created_at: number;
  updated_at: number;
};

function asMode(value: string): Mode {
  return value === 'spelling' ? 'spelling' : 'recall';
}

function asVisibility(value: string): Visibility {
  return value === 'public' ? 'public' : 'private';
}

function asVerdict(value: string): Verdict {
  if (value === 'right' || value === 'wrong' || value === 'shown') {
    return value;
  }
  return 'shown';
}

function recipeFrom(record: DeckRecord): Recipe {
  return {
    promptField: record.recipe_prompt_field,
    answerField: record.recipe_answer_field,
    mode: asMode(record.recipe_mode),
  };
}

function parseValues(raw: string): Record<string, string> {
  const value = JSON.parse(raw) as unknown;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  const values: Record<string, string> = {};
  for (const [key, cell] of Object.entries(value)) {
    values[key] = typeof cell === 'string' ? cell : '';
  }
  return values;
}

function getFields(db: SQLiteDatabase, deckId: string): string[] {
  return db
    .getAllSync<{ name: string }>('SELECT name FROM fields WHERE deck_id = ? ORDER BY position ASC', deckId)
    .map((row) => row.name);
}

function readDeckRecord(db: SQLiteDatabase, id: string): DeckRecord | null {
  return db.getFirstSync<DeckRecord>(
    `SELECT id, title, visibility, cover_uri, parent_id, parent_title, recipe_prompt_field, recipe_answer_field,
            recipe_mode, review_misses, both_sides, cover_tone, created_at, updated_at
     FROM decks WHERE id = ?`,
    id,
  );
}

type CardRecord = { id: string; position: number; rung: number; card_values: string };

function readCardRecords(db: SQLiteDatabase, deckId: string): CardRecord[] {
  return db.getAllSync<CardRecord>(
    'SELECT id, position, rung, "values" AS card_values FROM cards WHERE deck_id = ? ORDER BY position ASC',
    deckId,
  );
}

function cardFrom(record: CardRecord, values: Record<string, string>): Card {
  return { id: record.id, rung: asRung(record.rung), values };
}

function touch(db: SQLiteDatabase, deckId: string) {
  db.runSync('UPDATE decks SET updated_at = ? WHERE id = ?', Date.now(), deckId);
}

function asCoverTone(value: string | null): CoverTone | null {
  if (value === 'light' || value === 'dark') {
    return value;
  }
  if (value && /^#[0-9a-fA-F]{6}$/.test(value)) {
    return value.toLowerCase() as CoverTone;
  }
  return null;
}

function readTested(db: SQLiteDatabase, deckId: string): Record<string, boolean> {
  const tested: Record<string, boolean> = {};
  const rows = db.getAllSync<{ name: string; tested: number }>(
    'SELECT name, tested FROM fields WHERE deck_id = ? ORDER BY position ASC',
    deckId,
  );
  for (const row of rows) {
    tested[row.name] = row.tested === 1;
  }
  return tested;
}

function testedForWrite(
  db: SQLiteDatabase,
  deckId: string,
  fields: readonly string[],
  recipe: Recipe,
): Record<string, boolean> {
  const known = readTested(db, deckId);
  const tested: Record<string, boolean> = {};
  for (const name of fields) {
    tested[name] = name === recipe.promptField || name === recipe.answerField ? true : (known[name] ?? false);
  }
  return tested;
}

function replaceFields(
  db: SQLiteDatabase,
  deckId: string,
  fields: readonly string[],
  tested: Readonly<Record<string, boolean>>,
) {
  db.runSync('DELETE FROM fields WHERE deck_id = ?', deckId);
  fields.forEach((name, position) => {
    db.runSync(
      'INSERT INTO fields (deck_id, position, name, tested) VALUES (?, ?, ?, ?)',
      deckId,
      position,
      name,
      tested[name] ? 1 : 0,
    );
  });
}

function writeValues(db: SQLiteDatabase, cards: Card[], fields: readonly string[]) {
  for (const card of cards) {
    db.runSync(
      'UPDATE cards SET "values" = ? WHERE id = ?',
      JSON.stringify(valuesForFields(card.values, fields)),
      card.id,
    );
  }
}

function applyFields(
  deckId: string,
  fields: string[],
  recipeOverride?: Recipe,
): { ok: true } | { ok: false; error: string } {
  const db = getDatabase();
  const current = readDeckRecord(db, deckId);
  if (!current) {
    return { ok: false, error: 'This deck is not on the phone.' };
  }
  const recipe = recipeOverride ?? recipeForFields(fields, recipeFrom(current));
  const cards = readCardRecords(db, deckId).map((record) => cardFrom(record, parseValues(record.card_values)));
  const tested = testedForWrite(db, deckId, fields, recipe);
  db.withTransactionSync(() => {
    replaceFields(db, deckId, fields, tested);
    writeValues(db, cards, fields);
    db.runSync(
      `UPDATE decks
       SET recipe_prompt_field = ?, recipe_answer_field = ?, updated_at = ?
       WHERE id = ?`,
      recipe.promptField,
      recipe.answerField,
      Date.now(),
      deckId,
    );
    syncDeckMemoryIn(db, deckId);
  });
  return { ok: true };
}

export function listDecks(now = Date.now()): DeckSummary[] {
  return getDatabase()
    .getAllSync<{
      id: string;
      title: string;
      visibility: string;
      cover_uri: string | null;
      cover_tone: string | null;
      parent_id: string | null;
      parent_title: string | null;
      updated_at: number;
      card_count: number;
      practice_waiting: number | null;
      review_waiting: number | null;
    }>(
      `SELECT d.id, d.title, d.visibility, d.cover_uri, d.cover_tone, d.parent_id, d.parent_title, d.updated_at,
              COUNT(c.id) AS card_count,
              COALESCE(w.practice, 0) AS practice_waiting,
              COALESCE(w.review, 0) AS review_waiting
       FROM decks d
       LEFT JOIN cards c ON c.deck_id = d.id
       LEFT JOIN (
         SELECT deck_id,
                SUM(CASE WHEN state IN (0, 1, 3) AND due <= ? THEN 1 ELSE 0 END) AS practice,
                SUM(CASE WHEN state = 2 AND due <= ? THEN 1 ELSE 0 END) AS review
         FROM recall_targets
         WHERE suspended = 0
         GROUP BY deck_id
       ) w ON w.deck_id = d.id
       GROUP BY d.id
       ORDER BY d.updated_at DESC`,
      now,
      now,
    )
    .map((row) => ({
      id: row.id,
      title: row.title,
      cardCount: row.card_count,
      coverUri: row.cover_uri,
      coverTone: asCoverTone(row.cover_tone),
      visibility: asVisibility(row.visibility),
      parentId: row.parent_id,
      parentTitle: row.parent_title,
      updatedAt: row.updated_at,
      practiceWaiting: row.practice_waiting ?? 0,
      reviewWaiting: row.review_waiting ?? 0,
    }));
}

export function createDeck(input: CreateDeckInput = {}): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  const title = input.title?.trim() || 'Untitled deck';
  const visibility = input.visibility === 'public' ? 'public' : 'private';
  const coverUri = input.coverUri ?? null;
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO decks (
         id, title, visibility, cover_uri, cover_tone, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, both_sides, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, 0, 1, ?, ?)`,
      id,
      title,
      visibility,
      coverUri,
      input.coverTone ?? null,
      DEFAULT_RECIPE.promptField,
      DEFAULT_RECIPE.answerField,
      DEFAULT_RECIPE.mode,
      now,
      now,
    );
    const tested: Record<string, boolean> = {};
    for (const name of DEFAULT_FIELDS) {
      tested[name] = true;
    }
    replaceFields(db, id, DEFAULT_FIELDS, tested);
  });
  return id;
}

export function getDeckDetail(id: string): DeckDetail | null {
  const db = getDatabase();
  const record = readDeckRecord(db, id);
  if (!record) {
    return null;
  }
  const fields = getFields(db, id);
  const recipe = recipeFrom(record);
  const cards = readCardRecords(db, id).map((card) => {
    const flip = cardFlip(parseValues(card.card_values), fields, recipe);
    return { id: card.id, preview: flip.face, back: flip.back };
  });
  return {
    id: record.id,
    title: record.title,
    coverUri: record.cover_uri,
    coverTone: asCoverTone(record.cover_tone),
    visibility: asVisibility(record.visibility),
    parentId: record.parent_id,
    parentTitle: record.parent_title,
    fields,
    tested: testedForWrite(db, id, fields, recipe),
    recipe,
    bothSides: record.both_sides === 1,
    reviewMisses: record.review_misses === 1,
    cards,
  };
}

export function getExportDeck(id: string): Deck | null {
  const db = getDatabase();
  const record = readDeckRecord(db, id);
  if (!record) {
    return null;
  }
  const fields = getFields(db, id);
  const order: string[] = [];
  const cards = new Map<string, Card>();
  for (const stored of readCardRecords(db, id)) {
    const card = cardFrom(stored, valuesForFields(parseValues(stored.card_values), fields));
    order.push(card.id);
    cards.set(card.id, card);
  }
  const attempts = db
    .getAllSync<{
      id: string;
      deck_id: string;
      card_id: string;
      mode: string;
      prompt_field: string;
      answer_field: string;
      response: string;
      verdict: string;
      assisted: number;
      created_at: number;
    }>(
      `SELECT id, deck_id, card_id, mode, prompt_field, answer_field, response, verdict, assisted, created_at
       FROM attempts WHERE deck_id = ? ORDER BY created_at ASC`,
      id,
    )
    .map(
      (attempt): Attempt => ({
        id: attempt.id,
        deckId: attempt.deck_id,
        cardId: attempt.card_id,
        mode: asMode(attempt.mode),
        promptField: attempt.prompt_field,
        answerField: attempt.answer_field,
        response: attempt.response,
        verdict: asVerdict(attempt.verdict),
        assisted: attempt.assisted === 1,
        createdAt: attempt.created_at,
      }),
    );
  const recipe = recipeFrom(record);
  const targets = readTargets(db, id);
  const tags = readTags(db, id);
  return {
    id: record.id,
    title: record.title,
    visibility: asVisibility(record.visibility),
    parent: record.parent_id ? { id: record.parent_id, title: record.parent_title ?? '' } : null,
    fields,
    fieldTested: testedForWrite(db, id, fields, recipe),
    bothSides: record.both_sides === 1,
    recipe,
    reviewMisses: record.review_misses === 1,
    order,
    cards,
    attempts,
    targets,
    tags,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function readTargets(db: SQLiteDatabase, deckId: string): RecallTarget[] {
  return db
    .getAllSync<{
      id: string;
      card_id: string;
      prompt_field: string;
      answer_field: string;
      span: string;
      due: number;
      stability: number;
      difficulty: number;
      scheduled_days: number;
      learning_steps: number;
      reps: number;
      lapses: number;
      state: number;
      last_review: number | null;
      suspended: number;
    }>(
      `SELECT id, card_id, prompt_field, answer_field, span, due, stability, difficulty, scheduled_days,
              learning_steps, reps, lapses, state, last_review, suspended
       FROM recall_targets WHERE deck_id = ? ORDER BY due ASC`,
      deckId,
    )
    .map((row) => ({
      id: row.id,
      cardId: row.card_id,
      promptField: row.prompt_field,
      answerField: row.answer_field,
      span: row.span.length > 0 ? row.span : null,
      suspended: row.suspended === 1,
      memory: {
        due: row.due,
        stability: row.stability,
        difficulty: row.difficulty,
        scheduledDays: row.scheduled_days,
        learningSteps: row.learning_steps,
        reps: row.reps,
        lapses: row.lapses,
        state: row.state,
        lastReview: row.last_review,
      } satisfies MemoryState,
    }));
}

function readTags(db: SQLiteDatabase, deckId: string): CardTag[] {
  return db
    .getAllSync<{ card_id: string; tag_id: string; name: string }>(
      `SELECT ct.card_id, ct.tag_id, t.name
       FROM card_tags ct
       JOIN tags t ON t.id = ct.tag_id
       JOIN cards c ON c.id = ct.card_id
       WHERE c.deck_id = ?
       ORDER BY t.name COLLATE NOCASE ASC`,
      deckId,
    )
    .map((row) => ({ cardId: row.card_id, tagId: row.tag_id, name: row.name }));
}

export function updateTitle(deckId: string, title: string) {
  const next = title.trim() || 'Untitled deck';
  getDatabase().runSync('UPDATE decks SET title = ?, updated_at = ? WHERE id = ?', next, Date.now(), deckId);
}

export function setReviewMisses(deckId: string, enabled: boolean) {
  getDatabase().runSync(
    'UPDATE decks SET review_misses = ?, updated_at = ? WHERE id = ?',
    enabled ? 1 : 0,
    Date.now(),
    deckId,
  );
}

export function setBothSides(deckId: string, enabled: boolean) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('UPDATE decks SET both_sides = ?, updated_at = ? WHERE id = ?', enabled ? 1 : 0, Date.now(), deckId);
    syncDeckMemoryIn(db, deckId);
  });
}

export function setCoverTone(deckId: string, tone: CoverTone | null, touchUpdated = true) {
  if (touchUpdated) {
    getDatabase().runSync('UPDATE decks SET cover_tone = ?, updated_at = ? WHERE id = ?', tone, Date.now(), deckId);
    return;
  }
  getDatabase().runSync('UPDATE decks SET cover_tone = ? WHERE id = ?', tone, deckId);
}

export function setFieldTested(deckId: string, name: string, tested: boolean) {
  const db = getDatabase();
  const current = readDeckRecord(db, deckId);
  if (!current) {
    return;
  }
  const recipe = recipeFrom(current);
  if (name === recipe.promptField || name === recipe.answerField) {
    return;
  }
  db.withTransactionSync(() => {
    db.runSync('UPDATE fields SET tested = ? WHERE deck_id = ? AND name = ?', tested ? 1 : 0, deckId, name);
    syncDeckMemoryIn(db, deckId);
    touch(db, deckId);
  });
}

export function saveRecipe(deckId: string, recipe: Recipe) {
  const db = getDatabase();
  const fields = getFields(db, deckId);
  if (!fields.includes(recipe.promptField) || !fields.includes(recipe.answerField)) {
    return;
  }
  db.runSync(
    `UPDATE decks
     SET recipe_prompt_field = ?, recipe_answer_field = ?, recipe_mode = ?, updated_at = ?
     WHERE id = ?`,
    recipe.promptField,
    recipe.answerField,
    recipe.mode,
    Date.now(),
    deckId,
  );
  syncDeckMemoryIn(db, deckId);
}

export function addDeckField(deckId: string, raw: string): { ok: true } | { ok: false; error: string } {
  const result = addField(getFields(getDatabase(), deckId), raw);
  if (!result.ok) {
    return result;
  }
  return applyFields(deckId, result.fields);
}

export function removeDeckField(deckId: string, name: string): { ok: true } | { ok: false; error: string } {
  const db = getDatabase();
  const current = readDeckRecord(db, deckId);
  if (!current) {
    return { ok: false, error: 'This deck is not on the phone.' };
  }
  const result = removeField(getFields(db, deckId), name, recipeFrom(current));
  if (!result.ok) {
    return result;
  }
  return applyFields(deckId, result.fields);
}

/** Move an extra field among extras only; face headings stay locked. */
export function moveDeckField(deckId: string, name: string, direction: -1 | 1) {
  const db = getDatabase();
  const current = readDeckRecord(db, deckId);
  if (!current) {
    return;
  }
  const recipe = recipeFrom(current);
  applyFields(deckId, moveExtraField(getFields(db, deckId), recipe, name, direction), recipe);
}

export function reorderDeckExtraFields(deckId: string, orderedExtras: readonly string[]) {
  const db = getDatabase();
  const current = readDeckRecord(db, deckId);
  if (!current) {
    return;
  }
  const recipe = recipeFrom(current);
  applyFields(deckId, reorderExtraFields(getFields(db, deckId), recipe, orderedExtras), recipe);
}

export function renameDeckField(
  deckId: string,
  from: string,
  raw: string,
): { ok: true } | { ok: false; error: string } {
  const db = getDatabase();
  const current = readDeckRecord(db, deckId);
  if (!current) {
    return { ok: false, error: 'This deck is not on the phone.' };
  }
  const recipe = recipeFrom(current);
  const result = renameField(getFields(db, deckId), recipe, from, raw);
  if (!result.ok) {
    return result;
  }
  if (result.to === from) {
    return { ok: true };
  }
  const cards = readCardRecords(db, deckId).map((record) =>
    cardFrom(record, renameValues(parseValues(record.card_values), from, result.to)),
  );
  const previous = readTested(db, deckId);
  const tested: Record<string, boolean> = {};
  for (const name of result.fields) {
    const source = name === result.to ? from : name;
    tested[name] =
      name === result.recipe.promptField || name === result.recipe.answerField ? true : (previous[source] ?? false);
  }
  db.withTransactionSync(() => {
    renameTargetFields(db, deckId, from, result.to);
    replaceFields(db, deckId, result.fields, tested);
    writeValues(db, cards, result.fields);
    db.runSync(
      `UPDATE decks
       SET recipe_prompt_field = ?, recipe_answer_field = ?, updated_at = ?
       WHERE id = ?`,
      result.recipe.promptField,
      result.recipe.answerField,
      Date.now(),
      deckId,
    );
    syncDeckMemoryIn(db, deckId);
  });
  return { ok: true };
}

export function saveCard(
  deckId: string,
  cardId: string,
  values: Record<string, string>,
): { ok: true; id: string } | { ok: false; error: string } {
  const error = cardValuesError(values);
  if (error) {
    return { ok: false, error };
  }
  const db = getDatabase();
  const fields = getFields(db, deckId);
  const stored = JSON.stringify(valuesForFields(values, fields));
  let savedId = cardId;
  db.withTransactionSync(() => {
    if (cardId === 'new') {
      savedId = createId();
      const position =
        db.getFirstSync<{ max_position: number | null }>(
          'SELECT MAX(position) AS max_position FROM cards WHERE deck_id = ?',
          deckId,
        )?.max_position ?? -1;
      db.runSync(
        'INSERT INTO cards (id, deck_id, position, "values") VALUES (?, ?, ?, ?)',
        savedId,
        deckId,
        position + 1,
        stored,
      );
    } else {
      db.runSync('UPDATE cards SET "values" = ? WHERE id = ? AND deck_id = ?', stored, cardId, deckId);
    }
    syncDeckMemoryIn(db, deckId);
    touch(db, deckId);
  });
  return { ok: true, id: savedId };
}

export function deleteCard(deckId: string, cardId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    deleteCardMemory(db, cardId);
    db.runSync('DELETE FROM attempts WHERE card_id = ?', cardId);
    db.runSync('DELETE FROM cards WHERE id = ? AND deck_id = ?', cardId, deckId);
    const remaining = db.getAllSync<{ id: string }>(
      'SELECT id FROM cards WHERE deck_id = ? ORDER BY position ASC',
      deckId,
    );
    remaining.forEach((card, position) => {
      db.runSync('UPDATE cards SET position = ? WHERE id = ?', position, card.id);
    });
    touch(db, deckId);
  });
}

export function deleteDeck(deckId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    deleteDeckMemory(db, deckId);
    db.runSync('DELETE FROM attempts WHERE deck_id = ?', deckId);
    db.runSync('DELETE FROM cards WHERE deck_id = ?', deckId);
    db.runSync('DELETE FROM fields WHERE deck_id = ?', deckId);
    db.runSync('DELETE FROM decks WHERE id = ?', deckId);
  });
}

export function getCard(cardId: string): StoredCard | null {
  const record = getDatabase().getFirstSync<{ id: string; card_values: string }>(
    'SELECT id, "values" AS card_values FROM cards WHERE id = ?',
    cardId,
  );
  if (!record) {
    return null;
  }
  return { id: record.id, values: parseValues(record.card_values) };
}

function blankSpan(value: string, span: string): string {
  const index = value.indexOf(span);
  if (index < 0) {
    return value.trim();
  }
  return `${value.slice(0, index)}___${value.slice(index + span.length)}`.trim();
}

export function getSessionPlan(deckId: string, kind: SessionKind = 'practice'): SessionPlan | null {
  const db = getDatabase();
  const record = readDeckRecord(db, deckId);
  if (!record) {
    return null;
  }
  const now = Date.now();
  const recipe = recipeFrom(record);
  const rows = readCardRecords(db, deckId);
  const cards = new Map<string, { rung: Rung; values: Record<string, string> }>();
  const answerPool: string[] = [];
  for (const row of rows) {
    const values = parseValues(row.card_values);
    cards.set(row.id, { rung: asRung(row.rung), values });
    const answer = (values[recipe.answerField] ?? '').trim();
    if (answer) {
      answerPool.push(answer);
    }
  }
  const due = db.getAllSync<{
    id: string;
    card_id: string;
    prompt_field: string;
    answer_field: string;
    span: string;
    state: number;
    due: number;
    stability: number;
    last_review: number | null;
  }>(
    `SELECT id, card_id, prompt_field, answer_field, span, state, due, stability, last_review
     FROM recall_targets
     WHERE deck_id = ? AND suspended = 0 AND due <= ?`,
    deckId,
    now,
  );
  const askable = [];
  for (const row of due) {
    const card = cards.get(row.card_id);
    if (!card) {
      continue;
    }
    const answer = (row.span || card.values[row.answer_field] || '').trim();
    if (!answer) {
      continue;
    }
    askable.push({
      id: row.id,
      cardId: row.card_id,
      state: row.state,
      due: row.due,
      stability: row.stability,
      lastReview: row.last_review,
      promptField: row.prompt_field,
      answerField: row.answer_field,
      span: row.span,
    });
  }
  const selected = selectDueTargets(askable, kind, now);
  const items: SessionItem[] = [];
  for (const target of selected) {
    const card = cards.get(target.cardId);
    if (!card) {
      continue;
    }
    const span = target.span.length > 0 ? target.span : null;
    const answerText = (span ?? card.values[target.answerField] ?? '').trim();
    if (!answerText) {
      continue;
    }
    const promptText = span
      ? blankSpan(card.values[target.answerField] ?? '', span)
      : (card.values[target.promptField] ?? '').trim();
    const challenge = booleanChallenge({
      targetId: target.id,
      prompt: promptText,
      answer: answerText,
      pool: answerPool,
    });
    items.push({
      id: target.cardId,
      targetId: target.id,
      rung: card.rung,
      values: card.values,
      promptField: target.promptField,
      answerField: target.answerField,
      span,
      promptText,
      answerText,
      form: challenge ? 'boolean' : 'scaffold',
      statement: challenge?.statement ?? '',
      booleanExpected: challenge?.expected ?? false,
    });
  }
  const waiting = db.getFirstSync<{ practice: number | null; review: number | null }>(
    `SELECT
       SUM(CASE WHEN state IN (0, 1, 3) THEN 1 ELSE 0 END) AS practice,
       SUM(CASE WHEN state = 2 THEN 1 ELSE 0 END) AS review
     FROM recall_targets
     WHERE deck_id = ? AND suspended = 0 AND due <= ?`,
    deckId,
    now,
  );
  return {
    title: record.title,
    fields: getFields(db, deckId),
    recipe,
    kind,
    items,
    answerPool,
    practiceWaiting: waiting?.practice ?? 0,
    reviewWaiting: waiting?.review ?? 0,
    cardCount: rows.length,
  };
}

export function recordAttempt(input: {
  deckId: string;
  cardId: string;
  targetId: string;
  mode: Mode;
  promptField: string;
  answerField: string;
  response: string;
  verdict: Verdict;
  assisted: boolean;
  rung: Rung;
}) {
  const db = getDatabase();
  const now = Date.now();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO attempts (
         id, deck_id, card_id, mode, prompt_field, answer_field, response, verdict, assisted, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      createId(),
      input.deckId,
      input.cardId,
      input.mode,
      input.promptField,
      input.answerField,
      input.response,
      input.verdict,
      input.assisted ? 1 : 0,
      now,
    );
    db.runSync('UPDATE cards SET rung = ? WHERE id = ? AND deck_id = ?', input.rung, input.cardId, input.deckId);
    if (input.verdict === 'right' || input.verdict === 'wrong') {
      gradeTargetIn(db, input.targetId, ratingFor(input.verdict, input.assisted), now);
    }
    touch(db, input.deckId);
  });
}

/** The newest private copy made from this public deck, or null when none is on this device. */
export function deckIdForParent(parentId: string): string | null {
  const row = getDatabase().getFirstSync<{ id: string }>(
    'SELECT id FROM decks WHERE parent_id = ? ORDER BY updated_at DESC LIMIT 1',
    parentId,
  );
  return row?.id ?? null;
}

export function remixSeed(seed: SeedList): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO decks (
         id, title, visibility, cover_uri, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, both_sides, created_at, updated_at
       ) VALUES (?, ?, 'private', NULL, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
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
    const tested: Record<string, boolean> = {};
    for (const name of seed.fields) {
      tested[name] = name === seed.recipe.promptField || name === seed.recipe.answerField;
    }
    replaceFields(db, id, seed.fields, tested);
    seed.cards.forEach((card, position) => {
      db.runSync(
        'INSERT INTO cards (id, deck_id, position, "values") VALUES (?, ?, ?, ?)',
        createId(),
        id,
        position,
        JSON.stringify(valuesForFields(card.values, seed.fields)),
      );
    });
    syncDeckMemoryIn(db, id, now);
  });
  return id;
}

/** A discovered deck becomes a private copy. Its schedule starts fresh on this phone. */
export function copyImportedDeck(source: Deck, coverUri: string | null = null): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  const cover = coverUri && coverUri.length > 0 ? coverUri : null;
  const idMap = new Map<string, string>();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO decks (
         id, title, visibility, cover_uri, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, both_sides, created_at, updated_at
       ) VALUES (?, ?, 'private', ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
      id,
      source.title,
      cover,
      source.id,
      source.title,
      source.recipe.promptField,
      source.recipe.answerField,
      source.recipe.mode,
      source.bothSides ? 1 : 0,
      now,
      now,
    );
    const tested: Record<string, boolean> = {};
    for (const name of source.fields) {
      tested[name] =
        source.fieldTested[name] ?? (name === source.recipe.promptField || name === source.recipe.answerField);
    }
    replaceFields(db, id, source.fields, tested);
    source.order.forEach((cardId, position) => {
      const card = source.cards.get(cardId);
      if (!card) {
        return;
      }
      const nextId = createId();
      idMap.set(cardId, nextId);
      db.runSync(
        'INSERT INTO cards (id, deck_id, position, "values", rung) VALUES (?, ?, ?, ?, 1)',
        nextId,
        id,
        position,
        JSON.stringify(valuesForFields(card.values, source.fields)),
      );
    });
    for (const tag of source.tags) {
      const cardId = idMap.get(tag.cardId);
      if (!cardId) {
        continue;
      }
      let tagId = db.getFirstSync<{ id: string }>('SELECT id FROM tags WHERE name = ? COLLATE NOCASE', tag.name)?.id;
      if (!tagId) {
        tagId = createId();
        db.runSync('INSERT INTO tags (id, name) VALUES (?, ?)', tagId, tag.name);
      }
      db.runSync('INSERT OR IGNORE INTO card_tags (card_id, tag_id) VALUES (?, ?)', cardId, tagId);
    }
    syncDeckMemoryIn(db, id, now);
  });
  return id;
}
