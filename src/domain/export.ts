import { cellsForFields } from './fields';
import type { Attempt, Piece, PieceParent, Recipe, Verdict } from './types';

export type ExportFormat = 'folio' | 'markdown' | 'csv' | 'anki' | 'quizlet';

export type BuiltExport = {
  format: ExportFormat;
  filename: string;
  mimeType: string;
  uti: string;
  contents: string;
};

type FolioFile = {
  format: 'folio';
  version: 1;
  piece: {
    id: string;
    title: string;
    visibility: 'private';
    parent: PieceParent | null;
    fields: string[];
    recipe: Recipe;
    reviewMisses: boolean;
    rows: { id: string; cells: Record<string, string> }[];
    attempts: Attempt[];
  };
};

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
  return slug || 'piece';
}

export function quizletCard(
  fields: readonly string[],
  cells: Record<string, string>,
  recipe: Recipe,
): { term: string; definition: string } {
  const extras = fields.filter((field) => field !== recipe.promptField && field !== recipe.answerField);
  const definition = [cells[recipe.answerField] ?? '', ...extras.map((field) => cells[field] ?? '')].join(
    ' — ',
  );
  return {
    term: cells[recipe.promptField] ?? '',
    definition,
  };
}

export function toFolioJson(piece: Piece): string {
  const file: FolioFile = {
    format: 'folio',
    version: 1,
    piece: {
      id: piece.id,
      title: piece.title,
      visibility: piece.visibility,
      parent: piece.parent,
      fields: piece.fields,
      recipe: piece.recipe,
      reviewMisses: piece.reviewMisses,
      rows: piece.rows.map((row) => ({
        id: row.id,
        cells: cellsForFields(row.cells, piece.fields),
      })),
      attempts: piece.attempts,
    },
  };
  return JSON.stringify(file, null, 2);
}

export function parseFolioJson(source: string): Piece {
  const data = JSON.parse(source) as Partial<FolioFile>;
  if (data.format !== 'folio' || data.version !== 1 || !data.piece) {
    throw new Error('Not a Folio file.');
  }
  const piece = data.piece;
  if (!Array.isArray(piece.fields) || !piece.recipe || !Array.isArray(piece.rows) || !Array.isArray(piece.attempts)) {
    throw new Error('Not a Folio file.');
  }
  if (!MODES.has(piece.recipe.mode)) {
    throw new Error('Not a Folio file.');
  }
  for (const attempt of piece.attempts) {
    if (!VERDICTS.has(attempt.verdict) || !MODES.has(attempt.mode)) {
      throw new Error('Not a Folio file.');
    }
  }
  return {
    id: piece.id,
    title: piece.title,
    visibility: 'private',
    parent: piece.parent,
    fields: piece.fields,
    recipe: piece.recipe,
    reviewMisses: piece.reviewMisses,
    rows: piece.rows.map((row, index) => ({
      id: row.id,
      position: index,
      cells: row.cells,
    })),
    attempts: piece.attempts,
    createdAt: 0,
    updatedAt: 0,
  };
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function toCsv(piece: Piece): string {
  const header = piece.fields.map(csvCell).join(',');
  const lines = piece.rows.map((row) =>
    piece.fields.map((field) => csvCell(row.cells[field] ?? '')).join(','),
  );
  return [header, ...lines].join('\r\n');
}

export function toAnki(piece: Piece): string {
  const columns = piece.fields.join(',');
  const lines = piece.rows.map((row) =>
    piece.fields.map((field) => flattenLineCell(row.cells[field] ?? '')).join('\t'),
  );
  return [`#separator:Tab`, `#html:false`, `#columns:${columns}`, ...lines].join('\n');
}

export function toQuizlet(piece: Piece): string {
  return piece.rows
    .map((row) => {
      const card = quizletCard(piece.fields, row.cells, piece.recipe);
      return `${flattenLineCell(card.term)}\t${flattenLineCell(card.definition)}`;
    })
    .join('\n');
}

export function toMarkdown(piece: Piece): string {
  const lines = [`# ${piece.title}`, ''];
  if (piece.parent) {
    lines.push(`Remix of ${piece.parent.title}.`, '');
  }
  lines.push(
    `Recipe: ask ${piece.recipe.promptField}, check ${piece.recipe.answerField}, ${piece.recipe.mode}.`,
    '',
  );
  piece.rows.forEach((row, index) => {
    const label = row.cells[piece.fields[0] ?? '']?.trim() || `Row ${index + 1}`;
    lines.push(`## ${label}`, '');
    for (const field of piece.fields) {
      lines.push(`**${field}:** ${row.cells[field] ?? ''}`, '');
    }
  });
  return lines.join('\n');
}

export function buildExport(piece: Piece, format: ExportFormat): BuiltExport {
  const base = exportBaseName(piece.title);
  switch (format) {
    case 'folio':
      return {
        format,
        filename: `${base}.folio.json`,
        mimeType: 'application/json',
        uti: 'public.json',
        contents: toFolioJson(piece),
      };
    case 'markdown':
      return {
        format,
        filename: `${base}.md`,
        mimeType: 'text/markdown',
        uti: 'net.daringfireball.markdown',
        contents: toMarkdown(piece),
      };
    case 'csv':
      return {
        format,
        filename: `${base}.csv`,
        mimeType: 'text/csv',
        uti: 'public.comma-separated-values-text',
        contents: toCsv(piece),
      };
    case 'anki':
      return {
        format,
        filename: `${base}.anki.txt`,
        mimeType: 'text/plain',
        uti: 'public.plain-text',
        contents: toAnki(piece),
      };
    case 'quizlet':
      return {
        format,
        filename: `${base}.quizlet.txt`,
        mimeType: 'text/plain',
        uti: 'public.plain-text',
        contents: toQuizlet(piece),
      };
  }
}
