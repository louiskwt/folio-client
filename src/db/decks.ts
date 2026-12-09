// The API screens call for decks. Load here, decide with src/domain, write SQLite here.
// saveCard treats the card id "new" as an insert. That sentinel comes from the card route and is never stored.
// A full Deck (order plus a Map by id) is built in one pass for export. Screens ask for a smaller shape.

import type { SQLiteDatabase } from 'expo-sqlite';

import {
  addField,
  cardPreview,
  asRung,
  DEFAULT_FIELDS,
  DEFAULT_RECIPE,
  moveExtraField,
  recipeForFields,
  removeField,
  renameField,
  renameValues,
  reorderExtraFields,
  valuesForFields,
  type Attempt,
  type Card,
  type Deck,
  type Mode,
  type Recipe,
  type Rung,
  type Verdict,
  type Visibility,
} from '@/domain';
import type { SeedList } from '@/seeds/types';

import { getDatabase } from './client';
import { createId } from './ids';

export type DeckSummary = {
  id: string;
  title: string;
  cardCount: number;
  coverUri: string | null;
  visibility: Visibility;
  parentTitle: string | null;
  updatedAt: number;
};

export type DeckDetail = {
  id: string;
  title: string;
  coverUri: string | null;
  visibility: Visibility;
  parentTitle: string | null;
  fields: string[];
  recipe: Recipe;
  reviewMisses: boolean;
  cards: { id: string; preview: string }[];
};

export type CreateDeckInput = {
  title?: string;
  visibility?: Visibility;
  coverUri?: string | null;
};

export type SessionItem = {
  id: string;
  rung: Rung;
  values: Record<string, string>;
};

export type SessionPlan = {
  title: string;
  fields: string[];
  recipe: Recipe;
  reviewMisses: boolean;
  items: SessionItem[];
  /** Answer-field strings for every card in this deck. Distractors are chosen from here. */
  answerPool: string[];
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
            recipe_mode, review_misses, created_at, updated_at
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

function replaceFields(db: SQLiteDatabase, deckId: string, fields: readonly string[]) {
  db.runSync('DELETE FROM fields WHERE deck_id = ?', deckId);
  fields.forEach((name, position) => {
    db.runSync('INSERT INTO fields (deck_id, position, name) VALUES (?, ?, ?)', deckId, position, name);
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
  db.withTransactionSync(() => {
    replaceFields(db, deckId, fields);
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
  });
  return { ok: true };
}

export function listDecks(): DeckSummary[] {
  return getDatabase()
    .getAllSync<{
      id: string;
      title: string;
      visibility: string;
      cover_uri: string | null;
      parent_title: string | null;
      updated_at: number;
      card_count: number;
    }>(
      `SELECT d.id, d.title, d.visibility, d.cover_uri, d.parent_title, d.updated_at, COUNT(c.id) AS card_count
       FROM decks d
       LEFT JOIN cards c ON c.deck_id = d.id
       GROUP BY d.id
       ORDER BY d.updated_at DESC`,
    )
    .map((row) => ({
      id: row.id,
      title: row.title,
      cardCount: row.card_count,
      coverUri: row.cover_uri,
      visibility: asVisibility(row.visibility),
      parentTitle: row.parent_title,
      updatedAt: row.updated_at,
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
         id, title, visibility, cover_uri, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, created_at, updated_at
       ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?, ?, 0, ?, ?)`,
      id,
      title,
      visibility,
      coverUri,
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

export function getDeckDetail(id: string): DeckDetail | null {
  const db = getDatabase();
  const record = readDeckRecord(db, id);
  if (!record) {
    return null;
  }
  const fields = getFields(db, id);
  const cards = readCardRecords(db, id).map((card) => ({
    id: card.id,
    preview: cardPreview(parseValues(card.card_values), fields),
  }));
  return {
    id: record.id,
    title: record.title,
    coverUri: record.cover_uri,
    visibility: asVisibility(record.visibility),
    parentTitle: record.parent_title,
    fields,
    recipe: recipeFrom(record),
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
  return {
    id: record.id,
    title: record.title,
    visibility: asVisibility(record.visibility),
    parent: record.parent_id ? { id: record.parent_id, title: record.parent_title ?? '' } : null,
    fields,
    recipe: recipeFrom(record),
    reviewMisses: record.review_misses === 1,
    order,
    cards,
    attempts,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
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
  db.withTransactionSync(() => {
    replaceFields(db, deckId, result.fields);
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
  });
  return { ok: true };
}

export function saveCard(deckId: string, cardId: string, values: Record<string, string>): string {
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
    touch(db, deckId);
  });
  return savedId;
}

export function deleteCard(deckId: string, cardId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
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

export function getSessionPlan(deckId: string): SessionPlan | null {
  const db = getDatabase();
  const record = readDeckRecord(db, deckId);
  if (!record) {
    return null;
  }
  const reviewMisses = record.review_misses === 1;
  const recipe = recipeFrom(record);
  const rows = readCardRecords(db, deckId);
  // Newest attempt wins (created_at, then rowid). A misses session keeps a card only when that verdict is "wrong".
  // "shown" and "right" drop the card out. A card with no attempts stays out too.
  // The answer pool still includes every card, so chips can draw distractors from outside the walk.
  const missIds = reviewMisses
    ? new Set(
        db
          .getAllSync<{ id: string }>(
            `SELECT c.id
             FROM cards c
             WHERE c.deck_id = ?
               AND (
                 SELECT a.verdict FROM attempts a
                 WHERE a.card_id = c.id
                 ORDER BY a.created_at DESC, a.rowid DESC
                 LIMIT 1
               ) = 'wrong'
             ORDER BY c.position ASC`,
            deckId,
          )
          .map((card) => card.id),
      )
    : null;
  const items: SessionItem[] = [];
  const answerPool: string[] = [];
  for (const row of rows) {
    const values = parseValues(row.card_values);
    answerPool.push(values[recipe.answerField] ?? '');
    if (missIds && !missIds.has(row.id)) {
      continue;
    }
    items.push({ id: row.id, rung: asRung(row.rung), values });
  }
  return {
    title: record.title,
    fields: getFields(db, deckId),
    recipe,
    reviewMisses,
    items,
    answerPool,
  };
}

export function recordAttempt(input: {
  deckId: string;
  cardId: string;
  mode: Mode;
  promptField: string;
  answerField: string;
  response: string;
  verdict: Verdict;
  assisted: boolean;
  rung: Rung;
}) {
  const db = getDatabase();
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
      Date.now(),
    );
    db.runSync('UPDATE cards SET rung = ? WHERE id = ? AND deck_id = ?', input.rung, input.cardId, input.deckId);
    touch(db, input.deckId);
  });
}

export function remixSeed(seed: SeedList): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO decks (
         id, title, visibility, cover_uri, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, created_at, updated_at
       ) VALUES (?, ?, 'private', NULL, ?, ?, ?, ?, ?, 0, ?, ?)`,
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
    seed.cards.forEach((card, position) => {
      db.runSync(
        'INSERT INTO cards (id, deck_id, position, "values") VALUES (?, ?, ?, ?)',
        createId(),
        id,
        position,
        JSON.stringify(valuesForFields(card.values, seed.fields)),
      );
    });
  });
  return id;
}

/** A discovered deck becomes a private copy. Its schedule starts fresh on this phone. */
export function copyPublicDeck(source: Deck, coverUri: string | null): string {
  const db = getDatabase();
  const id = createId();
  const now = Date.now();
  const cover = coverUri && coverUri.length > 0 ? coverUri : null;
  db.withTransactionSync(() => {
    db.runSync(
      `INSERT INTO decks (
         id, title, visibility, cover_uri, parent_id, parent_title,
         recipe_prompt_field, recipe_answer_field, recipe_mode, review_misses, created_at, updated_at
       ) VALUES (?, ?, 'private', ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      id,
      source.title,
      cover,
      source.id,
      source.title,
      source.recipe.promptField,
      source.recipe.answerField,
      source.recipe.mode,
      now,
      now,
    );
    replaceFields(db, id, source.fields);
    let position = 0;
    for (const cardId of source.order) {
      const card = source.cards.get(cardId);
      if (!card) {
        continue;
      }
      db.runSync(
        'INSERT INTO cards (id, deck_id, position, "values") VALUES (?, ?, ?, ?)',
        createId(),
        id,
        position,
        JSON.stringify(valuesForFields(card.values, source.fields)),
      );
      position += 1;
    }
  });
  return id;
}
