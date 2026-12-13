// Recall targets, tags, reflections, and the schedule inspector.
// Screens and src/db/decks.ts call these. The grade rules live in src/domain/schedule.ts.

import type { SQLiteDatabase } from 'expo-sqlite';

import {
  activityGrid,
  cardValuesError,
  desiredWholeTargets,
  explainMemory,
  formatDue,
  gradeMemory,
  initialMemory,
  masteryCounts,
  reflectionError,
  spanStillPresent,
  type ActivityCell,
  type DueDeck,
  type DueSnapshot,
  type GradeName,
  type MasteryCounts,
  type MemoryState,
} from '@/domain';

import { getDatabase } from './client';
import { createId } from './ids';

type TargetMemoryRow = {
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
};

export type ScheduleLine = {
  id: string;
  cardId: string;
  label: string;
  suspended: boolean;
  state: string;
  dueLabel: string;
  retrievability: string;
  again: string;
  hard: string;
  good: string;
};

export type CardTagRow = { id: string; name: string };

export type RelatedCard = {
  cardId: string;
  deckId: string;
  deckTitle: string;
  preview: string;
};

export type ReflectionRow = {
  id: string;
  deckId: string | null;
  body: string;
  createdAt: number;
};

function parseValues(raw: string): Record<string, string> {
  try {
    const value = JSON.parse(raw) as unknown;
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return {};
    }
    const values: Record<string, string> = {};
    for (const [key, cell] of Object.entries(value)) {
      values[key] = typeof cell === 'string' ? cell : '';
    }
    return values;
  } catch {
    return {};
  }
}

function memoryFrom(row: TargetMemoryRow): MemoryState {
  return {
    due: row.due,
    stability: row.stability,
    difficulty: row.difficulty,
    scheduledDays: row.scheduled_days,
    learningSteps: row.learning_steps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    lastReview: row.last_review,
  };
}

function insertTarget(
  db: SQLiteDatabase,
  deckId: string,
  cardId: string,
  promptField: string,
  answerField: string,
  span: string,
  memory: MemoryState,
) {
  db.runSync(
    `INSERT INTO recall_targets (
       id, deck_id, card_id, prompt_field, answer_field, span,
       due, stability, difficulty, scheduled_days, learning_steps, reps, lapses, state, last_review, suspended
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    createId(),
    deckId,
    cardId,
    promptField,
    answerField,
    span,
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

function targetKey(prompt: string, answer: string, span: string): string {
  return `${prompt}\0${answer}\0${span}`;
}

export function syncDeckMemory(deckId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    syncDeckMemoryIn(db, deckId);
  });
}

export function syncDeckMemoryIn(db: SQLiteDatabase, deckId: string, now = Date.now()) {
  const deck = db.getFirstSync<{
    recipe_prompt_field: string;
    recipe_answer_field: string;
    both_sides: number;
  }>(
    `SELECT recipe_prompt_field, recipe_answer_field, both_sides FROM decks WHERE id = ?`,
    deckId,
  );
  if (!deck) {
    return;
  }
  const fields = db.getAllSync<{ name: string; tested: number }>(
    'SELECT name, tested FROM fields WHERE deck_id = ? ORDER BY position ASC',
    deckId,
  );
  const tested: string[] = [];
  for (const field of fields) {
    if (field.tested === 1) {
      tested.push(field.name);
    }
  }
  const desired = desiredWholeTargets({
    promptField: deck.recipe_prompt_field,
    answerField: deck.recipe_answer_field,
    bothSides: deck.both_sides === 1,
    tested,
  });
  const desiredKeys = new Set(desired.map((target) => targetKey(target.promptField, target.answerField, '')));
  const cards = db.getAllSync<{ id: string; card_values: string }>(
    'SELECT id, "values" AS card_values FROM cards WHERE deck_id = ?',
    deckId,
  );
  const existing = db.getAllSync<TargetMemoryRow>(
    `SELECT id, card_id, prompt_field, answer_field, span, due, stability, difficulty, scheduled_days,
            learning_steps, reps, lapses, state, last_review, suspended
     FROM recall_targets WHERE deck_id = ?`,
    deckId,
  );
  const byCard = new Map<string, TargetMemoryRow[]>();
  for (const row of existing) {
    const list = byCard.get(row.card_id);
    if (list) {
      list.push(row);
    } else {
      byCard.set(row.card_id, [row]);
    }
  }
  for (const card of cards) {
    const values = parseValues(card.card_values);
    const rows = byCard.get(card.id) ?? [];
    const byKey = new Map(rows.map((row) => [targetKey(row.prompt_field, row.answer_field, row.span), row]));
    for (const whole of desired) {
      const key = targetKey(whole.promptField, whole.answerField, '');
      const found = byKey.get(key);
      if (found) {
        if (found.suspended === 1) {
          db.runSync('UPDATE recall_targets SET suspended = 0 WHERE id = ?', found.id);
        }
      } else {
        insertTarget(db, deckId, card.id, whole.promptField, whole.answerField, '', initialMemory(false, now));
      }
    }
    for (const row of rows) {
      if (row.span === '') {
        if (!desiredKeys.has(targetKey(row.prompt_field, row.answer_field, '')) && row.suspended === 0) {
          db.runSync('UPDATE recall_targets SET suspended = 1 WHERE id = ?', row.id);
        }
        continue;
      }
      const present = spanStillPresent(values[row.answer_field] ?? '', row.span) ? 0 : 1;
      if (row.suspended !== present) {
        db.runSync('UPDATE recall_targets SET suspended = ? WHERE id = ?', present, row.id);
      }
    }
  }
}

export function gradeTargetIn(db: SQLiteDatabase, targetId: string, rating: GradeName, now = Date.now()) {
  const row = db.getFirstSync<TargetMemoryRow>(
    `SELECT id, card_id, prompt_field, answer_field, span, due, stability, difficulty, scheduled_days,
            learning_steps, reps, lapses, state, last_review, suspended
     FROM recall_targets WHERE id = ?`,
    targetId,
  );
  if (!row) {
    return;
  }
  const next = gradeMemory(memoryFrom(row), rating, now);
  db.runSync(
    `UPDATE recall_targets
     SET due = ?, stability = ?, difficulty = ?, scheduled_days = ?, learning_steps = ?,
         reps = ?, lapses = ?, state = ?, last_review = ?
     WHERE id = ?`,
    next.due,
    next.stability,
    next.difficulty,
    next.scheduledDays,
    next.learningSteps,
    next.reps,
    next.lapses,
    next.state,
    next.lastReview,
    targetId,
  );
}

export function addSpanTarget(
  deckId: string,
  cardId: string,
  field: string,
  span: string,
): { ok: true } | { ok: false; error: string } {
  const text = span.trim();
  if (!text) {
    return { ok: false, error: 'Select a word or phrase to recall.' };
  }
  const error = cardValuesError({ Recall: text });
  if (error) {
    return { ok: false, error };
  }
  const db = getDatabase();
  const card = db.getFirstSync<{ card_values: string }>(
    'SELECT "values" AS card_values FROM cards WHERE id = ? AND deck_id = ?',
    cardId,
    deckId,
  );
  if (!card) {
    return { ok: false, error: 'Save the card first.' };
  }
  const values = parseValues(card.card_values);
  if (!spanStillPresent(values[field] ?? '', text)) {
    return { ok: false, error: 'That selection is not in this field.' };
  }
  const existing = db.getFirstSync<{ id: string }>(
    `SELECT id FROM recall_targets
     WHERE card_id = ? AND prompt_field = ? AND answer_field = ? AND span = ?`,
    cardId,
    field,
    field,
    text,
  );
  if (existing) {
    db.runSync('UPDATE recall_targets SET suspended = 0 WHERE id = ?', existing.id);
    return { ok: true };
  }
  insertTarget(db, deckId, cardId, field, field, text, initialMemory(false, Date.now()));
  return { ok: true };
}

/** Spans marked for recall on one field. Empty spans are the whole-field target and are not painted. */
export function listFieldSpans(cardId: string, field: string): string[] {
  if (!cardId || cardId === 'new' || !field) return [];
  const rows = getDatabase().getAllSync<{ span: string }>(
    `SELECT span FROM recall_targets
     WHERE card_id = ? AND answer_field = ? AND suspended = 0 AND span != ''`,
    cardId,
    field,
  );
  const seen = new Set<string>();
  const spans: string[] = [];
  for (const row of rows) {
    if (!row.span || seen.has(row.span)) continue;
    seen.add(row.span);
    spans.push(row.span);
  }
  return spans;
}

export function listCardTags(cardId: string): CardTagRow[] {
  return getDatabase()
    .getAllSync<{ id: string; name: string }>(
      `SELECT t.id, t.name
       FROM card_tags ct
       JOIN tags t ON t.id = ct.tag_id
       WHERE ct.card_id = ?
       ORDER BY t.name COLLATE NOCASE ASC`,
      cardId,
    )
    .map((row) => ({ id: row.id, name: row.name }));
}

export function addCardTag(cardId: string, raw: string): { ok: true; tag: CardTagRow } | { ok: false; error: string } {
  const name = raw.trim();
  if (!name) {
    return { ok: false, error: 'Enter a tag.' };
  }
  if (name.length > 32) {
    return { ok: false, error: 'Keep a tag to 32 characters.' };
  }
  const db = getDatabase();
  const card = db.getFirstSync<{ id: string }>('SELECT id FROM cards WHERE id = ?', cardId);
  if (!card) {
    return { ok: false, error: 'Save the card first.' };
  }
  const existing = db.getFirstSync<{ id: string; name: string }>(
    'SELECT id, name FROM tags WHERE name = ? COLLATE NOCASE',
    name,
  );
  const tag = existing ?? { id: createId(), name };
  db.withTransactionSync(() => {
    if (!existing) {
      db.runSync('INSERT INTO tags (id, name) VALUES (?, ?)', tag.id, tag.name);
    }
    db.runSync('INSERT OR IGNORE INTO card_tags (card_id, tag_id) VALUES (?, ?)', cardId, tag.id);
  });
  return { ok: true, tag: { id: tag.id, name: tag.name } };
}

export function removeCardTag(cardId: string, tagId: string) {
  const db = getDatabase();
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM card_tags WHERE card_id = ? AND tag_id = ?', cardId, tagId);
    db.runSync('DELETE FROM tags WHERE id = ? AND id NOT IN (SELECT tag_id FROM card_tags)', tagId);
  });
}

export function relatedCards(cardId: string): RelatedCard[] {
  const rows = getDatabase().getAllSync<{
    card_id: string;
    deck_id: string;
    title: string;
    card_values: string;
  }>(
    `SELECT DISTINCT c.id AS card_id, c.deck_id, d.title, c."values" AS card_values
     FROM card_tags mine
     JOIN card_tags other ON other.tag_id = mine.tag_id AND other.card_id != mine.card_id
     JOIN cards c ON c.id = other.card_id
     JOIN decks d ON d.id = c.deck_id
     WHERE mine.card_id = ?
     LIMIT 8`,
    cardId,
  );
  return rows.map((row) => {
    const values = parseValues(row.card_values);
    let preview = 'Empty card';
    for (const value of Object.values(values)) {
      const text = value.replace(/\s+/g, ' ').trim();
      if (text) {
        preview = text;
        break;
      }
    }
    return { cardId: row.card_id, deckId: row.deck_id, deckTitle: row.title, preview };
  });
}

export function saveReflection(
  deckId: string | null,
  body: string,
): { ok: true } | { ok: false; error: string } {
  const text = body.trim();
  if (!text) {
    return { ok: true };
  }
  const error = reflectionError(text);
  if (error) {
    return { ok: false, error };
  }
  getDatabase().runSync(
    'INSERT INTO reflections (id, deck_id, body, created_at) VALUES (?, ?, ?, ?)',
    createId(),
    deckId,
    text,
    Date.now(),
  );
  return { ok: true };
}

export function listReflections(): ReflectionRow[] {
  return getDatabase()
    .getAllSync<{ id: string; deck_id: string | null; body: string; created_at: number }>(
      'SELECT id, deck_id, body, created_at FROM reflections ORDER BY created_at DESC LIMIT 40',
    )
    .map((row) => ({
      id: row.id,
      deckId: row.deck_id,
      body: row.body,
      createdAt: row.created_at,
    }));
}

export function loadActivity(now = Date.now()): { cells: ActivityCell[]; mastery: MasteryCounts } {
  const db = getDatabase();
  const origin = new Date(now);
  origin.setHours(0, 0, 0, 0);
  origin.setDate(origin.getDate() - 83);
  const timestamps =
    db
      .getAllSync<{ created_at: number }>('SELECT created_at FROM attempts WHERE created_at >= ?', origin.getTime())
      .map((row) => row.created_at) ?? [];
  const rows =
    db.getAllSync<{ state: number; due: number }>('SELECT state, due FROM recall_targets WHERE suspended = 0') ?? [];
  return { cells: activityGrid(timestamps, now), mastery: masteryCounts(rows, now) };
}

export function listSchedule(deckId: string, now = Date.now()): ScheduleLine[] {
  const db = getDatabase();
  const cards = db.getAllSync<{ id: string; card_values: string }>(
    'SELECT id, "values" AS card_values FROM cards WHERE deck_id = ?',
    deckId,
  );
  const valuesById = new Map(cards.map((card) => [card.id, parseValues(card.card_values)]));
  const rows = db.getAllSync<TargetMemoryRow>(
    `SELECT id, card_id, prompt_field, answer_field, span, due, stability, difficulty, scheduled_days,
            learning_steps, reps, lapses, state, last_review, suspended
     FROM recall_targets WHERE deck_id = ?
     ORDER BY due ASC`,
    deckId,
  );
  const lines: ScheduleLine[] = [];
  for (const row of rows) {
    const values = valuesById.get(row.card_id) ?? {};
    const memory = memoryFrom(row);
    const explained = explainMemory(memory, now);
    const answer = row.span || values[row.answer_field] || row.answer_field;
    const prompt = values[row.prompt_field] || row.prompt_field;
    lines.push({
      id: row.id,
      cardId: row.card_id,
      label: row.span ? `${row.prompt_field}: ${row.span}` : `${prompt} → ${answer}`,
      suspended: row.suspended === 1,
      state: explained.state,
      dueLabel: formatDue(memory.due, now),
      retrievability: `${Math.round(explained.retrievability * 100)}%`,
      again: formatDue(explained.againDue, now),
      hard: formatDue(explained.hardDue, now),
      good: formatDue(explained.goodDue, now),
    });
  }
  return lines;
}

export function loadDueSnapshot(now = Date.now()): DueSnapshot {
  const row = getDatabase().getFirstSync<{
    next_practice: number | null;
    next_review: number | null;
    practice_waiting: number | null;
    review_waiting: number | null;
  }>(
    `SELECT
       MIN(CASE WHEN state IN (0, 1, 3) THEN due END) AS next_practice,
       MIN(CASE WHEN state = 2 THEN due END) AS next_review,
       SUM(CASE WHEN state IN (0, 1, 3) AND due <= ? THEN 1 ELSE 0 END) AS practice_waiting,
       SUM(CASE WHEN state = 2 AND due <= ? THEN 1 ELSE 0 END) AS review_waiting
     FROM recall_targets
     WHERE suspended = 0`,
    now,
    now,
  );
  return {
    nextPracticeDue: row?.next_practice ?? null,
    nextReviewDue: row?.next_review ?? null,
    practiceWaiting: row?.practice_waiting ?? 0,
    reviewWaiting: row?.review_waiting ?? 0,
  };
}

export function listDueDecks(now = Date.now()): DueDeck[] {
  return (
    getDatabase().getAllSync<{ deck_id: string; practice: number | null; review: number | null }>(
      `SELECT deck_id,
              SUM(CASE WHEN state IN (0, 1, 3) AND due <= ? THEN 1 ELSE 0 END) AS practice,
              SUM(CASE WHEN state = 2 AND due <= ? THEN 1 ELSE 0 END) AS review
       FROM recall_targets
       WHERE suspended = 0 AND due <= ?
       GROUP BY deck_id`,
      now,
      now,
      now,
    ) ?? []
  )
    .map((row) => ({
      id: row.deck_id,
      practiceWaiting: row.practice ?? 0,
      reviewWaiting: row.review ?? 0,
    }))
    .filter((deck) => deck.practiceWaiting > 0 || deck.reviewWaiting > 0);
}

export function deleteCardMemory(db: SQLiteDatabase, cardId: string) {
  const tagIds = db.getAllSync<{ tag_id: string }>('SELECT tag_id FROM card_tags WHERE card_id = ?', cardId);
  db.runSync('DELETE FROM recall_targets WHERE card_id = ?', cardId);
  db.runSync('DELETE FROM card_tags WHERE card_id = ?', cardId);
  for (const tag of tagIds) {
    db.runSync('DELETE FROM tags WHERE id = ? AND id NOT IN (SELECT tag_id FROM card_tags)', tag.tag_id);
  }
}

export function deleteDeckMemory(db: SQLiteDatabase, deckId: string) {
  const cards = db.getAllSync<{ id: string }>('SELECT id FROM cards WHERE deck_id = ?', deckId);
  for (const card of cards) {
    deleteCardMemory(db, card.id);
  }
  db.runSync('DELETE FROM recall_targets WHERE deck_id = ?', deckId);
  db.runSync('DELETE FROM reflections WHERE deck_id = ?', deckId);
}

export function renameTargetFields(db: SQLiteDatabase, deckId: string, from: string, to: string) {
  db.runSync('UPDATE recall_targets SET prompt_field = ? WHERE deck_id = ? AND prompt_field = ?', to, deckId, from);
  db.runSync('UPDATE recall_targets SET answer_field = ? WHERE deck_id = ? AND answer_field = ?', to, deckId, from);
}
