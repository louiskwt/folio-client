// Serializers. They return strings. src/export/share.ts writes a cache file and opens the share sheet.
// parseFolioJson reads a Folio file back into a Deck. Version 2 is the current file.
// Version 1 files (piece, rows, cells, pieceId, rowId) still parse. No route calls the parser yet;
// import still needs a screen and a writer in src/db/decks.ts.

import { indexCards } from './deck';
import { valuesForFields } from './fields';
import { asRung } from './ladder';
import { cardIsMastered, initialMemory } from './schedule';
import type {
  Attempt,
  Card,
  CardTag,
  Deck,
  DeckParent,
  MemoryState,
  Mode,
  RecallTarget,
  Recipe,
  Rung,
  Verdict,
  Visibility,
} from './types';

export type ExportFormat = 'folio' | 'markdown' | 'csv' | 'anki' | 'quizlet';

export type BuiltExport = {
  format: ExportFormat;
  filename: string;
  mimeType: string;
  uti: string;
  contents: string;
};

type FolioCardFile = {
  id: string;
  values: Record<string, string>;
  rung: Rung;
};

type FolioFile = {
  format: 'folio';
  version: 2;
  deck: {
    id: string;
    title: string;
    visibility: 'private' | 'public';
    parent: DeckParent | null;
    fields: string[];
    recipe: Recipe;
    reviewMisses: boolean;
    bothSides?: boolean;
    fieldTested?: Record<string, boolean>;
    cards: FolioCardFile[];
    attempts: Attempt[];
    targets?: RecallTarget[];
    tags?: CardTag[];
  };
};

// Cover images are device-local file URIs and are not part of portable Folio JSON.

const VERDICTS = new Set<Verdict>(['right', 'wrong', 'shown']);
const MODES = new Set<Recipe['mode']>(['recall', 'spelling']);

export function flattenLineCell(value: string): string {
  return value.replace(/[\t\r\n]+/g, ' ');
}

export function exportBaseName(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'deck';
}

export function quizletCard(
  fields: readonly string[],
  values: Record<string, string>,
  recipe: Recipe,
): { term: string; definition: string } {
  const extras = fields.filter((field) => field !== recipe.promptField && field !== recipe.answerField);
  const definition = [values[recipe.answerField] ?? '', ...extras.map((field) => values[field] ?? '')].join(
    ' — ',
  );
  return {
    term: values[recipe.promptField] ?? '',
    definition,
  };
}

function orderedCards(deck: Deck): Card[] {
  const cards: Card[] = [];
  for (const id of deck.order) {
    const card = deck.cards.get(id);
    if (card) {
      cards.push(card);
    }
  }
  return cards;
}

export function toFolioJson(deck: Deck): string {
  const cards: FolioCardFile[] = [];
  for (const id of deck.order) {
    const card = deck.cards.get(id);
    if (!card) {
      continue;
    }
    cards.push({ id: card.id, rung: card.rung, values: valuesForFields(card.values, deck.fields) });
  }
  const file: FolioFile = {
    format: 'folio',
    version: 2,
    deck: {
      id: deck.id,
      title: deck.title,
      visibility: deck.visibility,
      parent: deck.parent,
      fields: deck.fields,
      recipe: deck.recipe,
      reviewMisses: deck.reviewMisses,
      bothSides: deck.bothSides,
      fieldTested: deck.fieldTested,
      cards,
      attempts: deck.attempts,
      targets: deck.targets,
      tags: deck.tags,
    },
  };
  return JSON.stringify(file, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function stringRecord(value: unknown): Record<string, string> | null {
  if (!isRecord(value)) {
    return null;
  }
  const values: Record<string, string> = {};
  for (const [key, cell] of Object.entries(value)) {
    if (typeof cell !== 'string') {
      return null;
    }
    values[key] = cell;
  }
  return values;
}

function readParent(value: unknown): DeckParent | null {
  if (value === null) {
    return null;
  }
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string') {
    throw new Error('Not a Folio file.');
  }
  return { id: value.id, title: value.title };
}

function readRecipe(value: unknown): Recipe {
  if (!isRecord(value) || typeof value.promptField !== 'string' || typeof value.answerField !== 'string') {
    throw new Error('Not a Folio file.');
  }
  if (typeof value.mode !== 'string' || !MODES.has(value.mode as Mode)) {
    throw new Error('Not a Folio file.');
  }
  return {
    promptField: value.promptField,
    answerField: value.answerField,
    mode: value.mode as Mode,
  };
}

function readAttempt(value: unknown, fallbackDeckId: string): Attempt {
  if (!isRecord(value)) {
    throw new Error('Not a Folio file.');
  }
  if (typeof value.mode !== 'string' || !MODES.has(value.mode as Mode)) {
    throw new Error('Not a Folio file.');
  }
  if (typeof value.verdict !== 'string' || !VERDICTS.has(value.verdict as Verdict)) {
    throw new Error('Not a Folio file.');
  }
  const deckId = typeof value.deckId === 'string' ? value.deckId : value.pieceId;
  const cardId = typeof value.cardId === 'string' ? value.cardId : value.rowId;
  if (
    typeof value.id !== 'string' ||
    typeof deckId !== 'string' ||
    typeof cardId !== 'string' ||
    typeof value.promptField !== 'string' ||
    typeof value.answerField !== 'string' ||
    typeof value.response !== 'string' ||
    typeof value.createdAt !== 'number'
  ) {
    throw new Error('Not a Folio file.');
  }
  return {
    id: value.id,
    deckId: deckId || fallbackDeckId,
    cardId,
    mode: value.mode as Mode,
    promptField: value.promptField,
    answerField: value.answerField,
    response: value.response,
    verdict: value.verdict as Verdict,
    assisted: value.assisted === true,
    createdAt: value.createdAt,
  };
}

function readCards(value: unknown, version: 1 | 2): Card[] {
  if (!Array.isArray(value)) {
    throw new Error('Not a Folio file.');
  }
  const cards: Card[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string') {
      throw new Error('Not a Folio file.');
    }
    const values = stringRecord(version === 1 ? item.cells : item.values);
    if (!values) {
      throw new Error('Not a Folio file.');
    }
    cards.push({ id: item.id, rung: asRung(item.rung), values });
  }
  return cards;
}

export function parseFolioJson(source: string): Deck {
  const data = JSON.parse(source) as unknown;
  if (!isRecord(data) || data.format !== 'folio' || (data.version !== 1 && data.version !== 2)) {
    throw new Error('Not a Folio file.');
  }
  const version = data.version;
  const body = version === 1 ? data.piece : data.deck;
  if (!isRecord(body) || typeof body.id !== 'string' || typeof body.title !== 'string') {
    throw new Error('Not a Folio file.');
  }
  if (!Array.isArray(body.fields) || body.fields.some((field) => typeof field !== 'string')) {
    throw new Error('Not a Folio file.');
  }
  if (typeof body.reviewMisses !== 'boolean' || !Array.isArray(body.attempts)) {
    throw new Error('Not a Folio file.');
  }
  const recipe = readRecipe(body.recipe);
  const cards = readCards(version === 1 ? body.rows : body.cards, version);
  const attempts = body.attempts.map((attempt) => readAttempt(attempt, body.id as string));
  const indexed = indexCards(cards);
  return {
    id: body.id,
    title: body.title,
    visibility: asVisibility(body.visibility),
    parent: readParent(body.parent),
    fields: body.fields as string[],
    recipe,
    reviewMisses: body.reviewMisses,
    bothSides: body.bothSides === true,
    fieldTested: readFieldTested(body.fieldTested, body.fields as string[], recipe),
    order: indexed.order,
    cards: indexed.cards,
    attempts,
    targets: readTargets(body.targets, cards, attempts, recipe),
    tags: readTags(body.tags),
    createdAt: 0,
    updatedAt: 0,
  };
}

function readFieldTested(
  value: unknown,
  fields: readonly string[],
  recipe: Recipe,
): Record<string, boolean> {
  const tested: Record<string, boolean> = {};
  const given = isRecord(value) ? value : null;
  for (const field of fields) {
    if (given && typeof given[field] === 'boolean') {
      tested[field] = given[field] as boolean;
    } else {
      tested[field] = field === recipe.promptField || field === recipe.answerField;
    }
  }
  return tested;
}

function readTags(value: unknown): CardTag[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const tags: CardTag[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.cardId !== 'string' || typeof item.tagId !== 'string' || typeof item.name !== 'string') {
      continue;
    }
    tags.push({ cardId: item.cardId, tagId: item.tagId, name: item.name });
  }
  return tags;
}

function readMemory(value: unknown, now: number, mastered: boolean): MemoryState {
  if (!isRecord(value) || typeof value.due !== 'number' || typeof value.state !== 'number') {
    return initialMemory(mastered, now);
  }
  return {
    due: value.due,
    stability: typeof value.stability === 'number' ? value.stability : 0,
    difficulty: typeof value.difficulty === 'number' ? value.difficulty : 0,
    scheduledDays: typeof value.scheduledDays === 'number' ? value.scheduledDays : 0,
    learningSteps: typeof value.learningSteps === 'number' ? value.learningSteps : 0,
    reps: typeof value.reps === 'number' ? value.reps : 0,
    lapses: typeof value.lapses === 'number' ? value.lapses : 0,
    state: value.state,
    lastReview: typeof value.lastReview === 'number' ? value.lastReview : null,
  };
}

function readTargets(
  value: unknown,
  cards: readonly Card[],
  attempts: readonly Attempt[],
  recipe: Recipe,
): RecallTarget[] {
  const now = Date.now();
  if (Array.isArray(value)) {
    const targets: RecallTarget[] = [];
    for (const item of value) {
      if (
        !isRecord(item) ||
        typeof item.id !== 'string' ||
        typeof item.cardId !== 'string' ||
        typeof item.promptField !== 'string' ||
        typeof item.answerField !== 'string'
      ) {
        continue;
      }
      const span = typeof item.span === 'string' && item.span.length > 0 ? item.span : null;
      targets.push({
        id: item.id,
        cardId: item.cardId,
        promptField: item.promptField,
        answerField: item.answerField,
        span,
        suspended: item.suspended === true,
        memory: readMemory(item.memory, now, false),
      });
    }
    return targets;
  }
  const latest = new Map<string, Verdict>();
  for (const attempt of attempts) {
    latest.set(attempt.cardId, attempt.verdict);
  }
  return cards.map((card) => ({
    id: `target-${card.id}-forward`,
    cardId: card.id,
    promptField: recipe.promptField,
    answerField: recipe.answerField,
    span: null,
    suspended: false,
    memory: initialMemory(cardIsMastered(card.rung, latest.get(card.id) ?? null), now),
  }));
}

function asVisibility(value: unknown): Visibility {
  return value === 'public' ? 'public' : 'private';
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(deck: Deck): string {
  const header = deck.fields.map(csvCell).join(',');
  const lines: string[] = [];
  for (const card of orderedCards(deck)) {
    lines.push(deck.fields.map((field) => csvCell(card.values[field] ?? '')).join(','));
  }
  return [header, ...lines].join('\r\n');
}

export function toAnki(deck: Deck): string {
  const columns = deck.fields.join(',');
  const lines = [`#separator:Tab`, `#html:false`, `#columns:${columns}`];
  for (const card of orderedCards(deck)) {
    lines.push(deck.fields.map((field) => flattenLineCell(card.values[field] ?? '')).join('\t'));
  }
  return lines.join('\n');
}

export function toQuizlet(deck: Deck): string {
  const lines: string[] = [];
  for (const card of orderedCards(deck)) {
    const quizlet = quizletCard(deck.fields, card.values, deck.recipe);
    lines.push(`${flattenLineCell(quizlet.term)}\t${flattenLineCell(quizlet.definition)}`);
  }
  return lines.join('\n');
}

export function toMarkdown(deck: Deck): string {
  const lines = [`# ${deck.title}`, ''];
  if (deck.parent) {
    lines.push(`Remix of ${deck.parent.title}.`, '');
  }
  lines.push(
    `Recipe: ask ${deck.recipe.promptField}, check ${deck.recipe.answerField}, ${deck.recipe.mode}.`,
    '',
  );
  let index = 0;
  for (const card of orderedCards(deck)) {
    const label = card.values[deck.fields[0] ?? '']?.trim() || `Card ${index + 1}`;
    lines.push(`## ${label}`, '');
    for (const field of deck.fields) {
      lines.push(`**${field}:** ${card.values[field] ?? ''}`, '');
    }
    index += 1;
  }
  return lines.join('\n');
}

export function buildExport(deck: Deck, format: ExportFormat): BuiltExport {
  const base = exportBaseName(deck.title);
  switch (format) {
    case 'folio':
      return {
        format,
        filename: `${base}.folio.json`,
        mimeType: 'application/json',
        uti: 'public.json',
        contents: toFolioJson(deck),
      };
    case 'markdown':
      return {
        format,
        filename: `${base}.md`,
        mimeType: 'text/markdown',
        uti: 'net.daringfireball.markdown',
        contents: toMarkdown(deck),
      };
    case 'csv':
      return {
        format,
        filename: `${base}.csv`,
        mimeType: 'text/csv',
        uti: 'public.comma-separated-values-text',
        contents: toCsv(deck),
      };
    case 'anki':
      return {
        format,
        filename: `${base}.anki.txt`,
        mimeType: 'text/plain',
        uti: 'public.plain-text',
        contents: toAnki(deck),
      };
    case 'quizlet':
      return {
        format,
        filename: `${base}.quizlet.txt`,
        mimeType: 'text/plain',
        uti: 'public.plain-text',
        contents: toQuizlet(deck),
      };
  }
}
