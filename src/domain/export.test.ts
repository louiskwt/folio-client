import { describe, expect, it } from 'vitest';

import { buildExport, parseFolioJson, quizletCard, toAnki, toCsv, toFolioJson, toMarkdown, toQuizlet } from './export';
import type { Piece } from './types';

const briefRows = [
  {
    headword: 'advocate',
    sense: 'publicly support a proposal',
    example: 'Several students ___ for a later start.',
  },
  {
    headword: 'undermine',
    sense: 'weaken something gradually',
    example: 'A vague ending can ___ a careful argument.',
  },
  {
    headword: 'substantial',
    sense: 'large enough to matter',
    example: 'The plan needs a ___ change.',
  },
  {
    headword: 'consequence',
    sense: 'a result of an action',
    example: 'One ___ of the fee is fewer members.',
  },
  {
    headword: 'reluctant',
    sense: 'unwilling because of doubt',
    example: 'Residents are ___ to accept it yet.',
  },
];

const piece: Piece = {
  id: 'piece-1',
  title: 'Formal lexis',
  visibility: 'private',
  parent: { id: 'seed-1', title: 'HKDSE English writing lexis' },
  fields: ['headword', 'sense', 'example'],
  recipe: { promptField: 'sense', answerField: 'headword', mode: 'spelling' },
  reviewMisses: false,
  rows: briefRows.map((cells, index) => ({
    id: `row-${index + 1}`,
    position: index,
    cells: index === 0 ? { ...cells, example: 'Line one\nline\ttwo' } : cells,
  })),
  attempts: [
    {
      id: 'attempt-1',
      pieceId: 'piece-1',
      rowId: 'row-1',
      mode: 'spelling',
      promptField: 'sense',
      answerField: 'headword',
      response: 'Advocate',
      verdict: 'right',
      createdAt: 10,
    },
  ],
  createdAt: 1,
  updatedAt: 2,
};

describe('exporters', () => {
  it('round-trips the recipe, remix parent, and attempts in Folio JSON', () => {
    const parsed = parseFolioJson(toFolioJson(piece));
    expect(parsed.recipe).toEqual(piece.recipe);
    expect(parsed.parent).toEqual(piece.parent);
    expect(parsed.attempts).toEqual(piece.attempts);
    expect(parsed.rows[0]?.cells.example).toBe('Line one\nline\ttwo');
    expect(parsed.fields).toEqual(piece.fields);
  });

  it('writes Anki headers and keeps every field on one line', () => {
    const anki = toAnki(piece);
    expect(anki.startsWith('#separator:Tab\n#html:false\n#columns:headword,sense,example\n')).toBe(true);
    const dataLines = anki.split('\n').filter((line) => line && !line.startsWith('#'));
    expect(dataLines).toHaveLength(briefRows.length);
    expect(dataLines[0]?.split('\t')).toEqual([
      'advocate',
      'publicly support a proposal',
      'Line one line two',
    ]);
  });

  it('builds a Quizlet card from the recipe and appends the other fields', () => {
    const card = quizletCard(piece.fields, briefRows[0], piece.recipe);
    expect(card).toEqual({
      term: 'publicly support a proposal',
      definition: 'advocate — Several students ___ for a later start.',
    });
    const lines = toQuizlet(piece).split('\n');
    expect(lines).toHaveLength(briefRows.length);
    expect(lines[0]).toBe(
      'publicly support a proposal\tadvocate — Line one line two',
    );
  });

  it('quotes CSV cells that contain commas or quotes', () => {
    const quoted: Piece = {
      ...piece,
      fields: ['example', 'headword'],
      rows: [
        {
          id: 'row-q',
          position: 0,
          cells: { example: 'say "hello", friend', headword: 'advocate' },
        },
      ],
    };
    expect(toCsv(quoted)).toBe('example,headword\r\n"say ""hello"", friend",advocate');
  });

  it('writes a readable Markdown list and names each export file', () => {
    expect(toMarkdown(piece)).toContain('## advocate');
    expect(toMarkdown(piece)).toContain('Remix of HKDSE English writing lexis.');
    expect(buildExport(piece, 'anki').filename).toBe('formal-lexis.anki.txt');
    expect(buildExport(piece, 'folio').contents).toContain('"format": "folio"');
  });
});
