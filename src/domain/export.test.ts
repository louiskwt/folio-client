import { describe, expect, it } from 'vitest';

import { indexCards } from './deck';
import { buildExport, parseFolioJson, quizletCard, toAnki, toCsv, toFolioJson, toMarkdown, toQuizlet } from './export';
import type { Deck } from './types';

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

const indexed = indexCards(
  briefRows.map((values, index) => ({
    id: `card-${index + 1}`,
    rung: index === 0 ? 2 : 1,
    values: index === 0 ? { ...values, example: 'Line one\nline\ttwo' } : values,
  })),
);

const deck: Deck = {
  id: 'deck-1',
  title: 'Formal lexis',
  visibility: 'private',
  parent: { id: 'seed-1', title: 'HKDSE English writing lexis' },
  fields: ['headword', 'sense', 'example'],
  recipe: { promptField: 'sense', answerField: 'headword', mode: 'spelling' },
  reviewMisses: false,
  bothSides: false,
  fieldTested: { headword: true, sense: true, example: false },
  order: indexed.order,
  cards: indexed.cards,
  targets: [],
  tags: [],
  attempts: [
    {
      id: 'attempt-1',
      deckId: 'deck-1',
      cardId: 'card-1',
      mode: 'spelling',
      promptField: 'sense',
      answerField: 'headword',
      response: 'Advocate',
      verdict: 'right',
      assisted: true,
      createdAt: 10,
    },
  ],
  createdAt: 1,
  updatedAt: 2,
};

describe('exporters', () => {
  it('round-trips the recipe, remix parent, and attempts in Folio JSON', () => {
    const parsed = parseFolioJson(toFolioJson(deck));
    expect(parsed.recipe).toEqual(deck.recipe);
    expect(parsed.parent).toEqual(deck.parent);
    expect(parsed.attempts).toEqual(deck.attempts);
    expect(parsed.order).toEqual(deck.order);
    expect(parsed.cards.get('card-1')?.values.example).toBe('Line one\nline\ttwo');
    expect(parsed.cards.get('card-1')?.rung).toBe(2);
    expect(parsed.cards.get('card-2')?.rung).toBe(1);
    expect(parsed.fields).toEqual(deck.fields);
    expect(toFolioJson(deck)).toContain('"version": 2');
  });

  it('reads a version 1 Folio file into a deck', () => {
    const parsed = parseFolioJson(
      JSON.stringify({
        format: 'folio',
        version: 1,
        piece: {
          id: 'piece-1',
          title: 'Formal lexis',
          visibility: 'private',
          parent: null,
          fields: ['headword', 'sense'],
          recipe: { promptField: 'sense', answerField: 'headword', mode: 'recall' },
          reviewMisses: false,
          rows: [{ id: 'row-1', cells: { headword: 'advocate', sense: 'support' } }],
          attempts: [
            {
              id: 'attempt-1',
              pieceId: 'piece-1',
              rowId: 'row-1',
              mode: 'recall',
              promptField: 'sense',
              answerField: 'headword',
              response: 'advocate',
              verdict: 'right',
              createdAt: 10,
            },
          ],
        },
      }),
    );
    expect(parsed.id).toBe('piece-1');
    expect(parsed.cards.get('row-1')?.values).toEqual({ headword: 'advocate', sense: 'support' });
    expect(parsed.cards.get('row-1')?.rung).toBe(1);
    expect(parsed.attempts[0]).toMatchObject({
      deckId: 'piece-1',
      cardId: 'row-1',
      verdict: 'right',
      assisted: false,
    });
  });

  it('writes Anki headers and keeps every field on one line', () => {
    const anki = toAnki(deck);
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
    const card = quizletCard(deck.fields, briefRows[0], deck.recipe);
    expect(card).toEqual({
      term: 'publicly support a proposal',
      definition: 'advocate — Several students ___ for a later start.',
    });
    const lines = toQuizlet(deck).split('\n');
    expect(lines).toHaveLength(briefRows.length);
    expect(lines[0]).toBe(
      'publicly support a proposal\tadvocate — Line one line two',
    );
  });

  it('quotes CSV cells that contain commas or quotes', () => {
    const quotedCards = indexCards([
      { id: 'card-q', rung: 1, values: { example: 'say "hello", friend', headword: 'advocate' } },
    ]);
    const quoted: Deck = {
      ...deck,
      fields: ['example', 'headword'],
      order: quotedCards.order,
      cards: quotedCards.cards,
    };
    expect(toCsv(quoted)).toBe('example,headword\r\n"say ""hello"", friend",advocate');
  });

  it('writes a readable Markdown list and names each export file', () => {
    expect(toMarkdown(deck)).toContain('## advocate');
    expect(toMarkdown(deck)).toContain('Remix of HKDSE English writing lexis.');
    expect(buildExport(deck, 'anki').filename).toBe('formal-lexis.anki.txt');
    expect(buildExport(deck, 'folio').contents).toContain('"format": "folio"');
  });
});
