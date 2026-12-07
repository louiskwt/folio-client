// Shared vocabulary for a deck.
// Deck is the full record: export, Folio JSON, and the domain tests use it.
// Screens usually hold a smaller shape from src/db/decks.ts (DeckSummary, DeckDetail, SessionPlan).
// The stored form of the same ideas is the tables in src/db/client.ts.
// order and cards are built in one pass when a full deck is loaded. SQLite keeps position, not this map.

export type Mode = 'recall' | 'spelling';

export type Verdict = 'right' | 'wrong' | 'shown';

/** Mastery ladder. 1 chips, 2 tiles, 3 single-word type, 4 phrase type (shown as Level 5). */
export type Rung = 1 | 2 | 3 | 4;

export type Visibility = 'private' | 'public';

export type Recipe = {
  promptField: string;
  answerField: string;
  mode: Mode;
};

export type Attempt = {
  id: string;
  deckId: string;
  cardId: string;
  mode: Mode;
  promptField: string;
  answerField: string;
  response: string;
  verdict: Verdict;
  /** Hint or a flip happened before this Check. */
  assisted: boolean;
  createdAt: number;
};

export type Card = {
  id: string;
  rung: Rung;
  values: Record<string, string>;
};

export type DeckParent = {
  id: string;
  title: string;
};

export type Deck = {
  id: string;
  title: string;
  visibility: Visibility;
  parent: DeckParent | null;
  fields: string[];
  recipe: Recipe;
  reviewMisses: boolean;
  order: string[];
  cards: Map<string, Card>;
  attempts: Attempt[];
  createdAt: number;
  updatedAt: number;
};

/** Blank decks start with renamable Heading / Body; seeds keep their own field names. */
export const DEFAULT_FIELDS = ['Heading', 'Body'] as const;

export const DEFAULT_RECIPE: Recipe = {
  promptField: 'Heading',
  answerField: 'Body',
  mode: 'recall',
};