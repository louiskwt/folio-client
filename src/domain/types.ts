export type Mode = 'recall' | 'spelling';

export type Verdict = 'right' | 'wrong' | 'shown';

export type Visibility = 'private';

export type Recipe = {
  promptField: string;
  answerField: string;
  mode: Mode;
};

export type Attempt = {
  id: string;
  pieceId: string;
  rowId: string;
  mode: Mode;
  promptField: string;
  answerField: string;
  response: string;
  verdict: Verdict;
  createdAt: number;
};

export type PieceRow = {
  id: string;
  position: number;
  cells: Record<string, string>;
};

export type PieceParent = {
  id: string;
  title: string;
};

export type Piece = {
  id: string;
  title: string;
  visibility: Visibility;
  parent: PieceParent | null;
  fields: string[];
  recipe: Recipe;
  reviewMisses: boolean;
  rows: PieceRow[];
  attempts: Attempt[];
  createdAt: number;
  updatedAt: number;
};

export const DEFAULT_FIELDS = ['headword', 'sense', 'example'] as const;

export const DEFAULT_RECIPE: Recipe = {
  promptField: 'sense',
  answerField: 'headword',
  mode: 'recall',
};
