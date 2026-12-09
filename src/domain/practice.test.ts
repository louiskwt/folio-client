import { describe, expect, it } from 'vitest';

import { RECALL_BLANK, concealRecalled, contentForFace } from './faces';
import {
  addField,
  cardFlip,
  moveExtraField,
  moveField,
  recipeForFields,
  removeField,
  renameField,
} from './fields';
import { clozeFromExample, findClozeExample, summaryCloze } from './cloze';
import {
  asRung,
  displayLevel,
  hintedChips,
  nextRung,
  nextTileHint,
  rungAfterPhraseMigration,
  scaffoldFor,
} from './ladder';
import { checkResponse, recipeIsPracticable, spellingMask, typeHintLabel } from './practice';
import { DEFAULT_RECIPE } from './types';

const fixtureRows = [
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

describe('card flip', () => {
  const values = {
    headword: 'maintain',
    sense: 'keep something at the same level',
    example: 'We must maintain the standard.',
  };
  const fields = ['headword', 'sense', 'example'];

  it('keeps the word on the face and turns to the sense', () => {
    expect(cardFlip(values, fields, { promptField: 'sense', answerField: 'headword' })).toEqual({
      face: 'maintain',
      back: 'keep something at the same level',
    });
  });
});

describe('conceal recalled field', () => {
  const values = {
    headword: 'maintain',
    sense: 'keep something at the same level',
    example: 'We must maintain the standard.',
  };
  const recipe = { promptField: 'sense', answerField: 'headword', mode: 'recall' as const };
  const fields = ['headword', 'sense', 'example'];

  it('drops the headword from both faces when that side is asked', () => {
    const shown = concealRecalled(values, 'headword', null);
    const front = contentForFace(shown, fields, recipe, 'front');
    const back = contentForFace(shown, fields, recipe, 'back');
    expect(front.primary).toBe('keep something at the same level');
    expect(back.primary).toBe(RECALL_BLANK);
    expect(`${front.primary}\n${front.secondary}\n${back.primary}\n${back.secondary}`).not.toContain('maintain');
  });

  it('drops the sense when the other side is asked', () => {
    const reverse = { ...recipe, promptField: 'headword', answerField: 'sense' };
    const shown = concealRecalled(values, 'sense', null);
    const front = contentForFace(shown, fields, reverse, 'front');
    const back = contentForFace(shown, fields, reverse, 'back');
    expect(front.primary).toBe('maintain');
    expect(back.primary).toBe(RECALL_BLANK);
    expect(`${front.primary}\n${front.secondary}\n${back.secondary}`).not.toContain('keep something at the same level');
  });
});

describe('practice', () => {
  it('matches a trimmed response without caring about case', () => {
    const result = checkResponse('  Advocate ', fixtureRows[0].headword, DEFAULT_RECIPE);
    expect(result).toEqual({ ok: true, verdict: 'right', expected: 'advocate' });
  });

  it('records a miss when the response differs', () => {
    const result = checkResponse('support', fixtureRows[0].headword, DEFAULT_RECIPE);
    expect(result.ok && result.verdict).toBe('wrong');
  });

  it('does not score an empty response', () => {
    expect(checkResponse('   ', 'advocate', DEFAULT_RECIPE)).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuses a recipe that asks and answers the same field', () => {
    const recipe = { ...DEFAULT_RECIPE, promptField: 'headword', answerField: 'headword' };
    expect(recipeIsPracticable(recipe)).toBe(false);
    expect(checkResponse('advocate', 'advocate', recipe)).toEqual({ ok: false, reason: 'same-field' });
  });

  it('draws a middle dot for each letter and keeps spaces', () => {
    expect(spellingMask('a b')).toBe('· ·');
    expect(spellingMask(fixtureRows[0].headword)).toBe('········');
  });

  it('labels a type hint with word count and first-letter blanks', () => {
    expect(typeHintLabel('advocate')).toBe('1 word | a _ _ _ _ _ _ _');
    expect(typeHintLabel('publicly support')).toBe('2 words | p _ _ _ _ _ _ _ | s _ _ _ _ _ _');
  });
});

describe('ladder', () => {
  const pool = [
    'advocate',
    'advise',
    'advance',
    'adverse',
    'a person who publicly supports a cause or policy',
  ];

  it('moves a one-word card up and down with a cap at rung 3', () => {
    const word = 'advocate';
    expect(nextRung(1, 'right', false, word)).toBe(2);
    expect(nextRung(2, 'right', false, word)).toBe(3);
    expect(nextRung(3, 'right', false, word)).toBe(3);
    expect(nextRung(4, 'right', false, word)).toBe(3);
    expect(nextRung(1, 'wrong', false, word)).toBe(1);
    expect(nextRung(3, 'wrong', false, word)).toBe(2);
  });

  it('moves a phrase to rung 4 and demotes rung 4 wrong to tiles', () => {
    const phrase = 'publicly support';
    expect(nextRung(2, 'right', false, phrase)).toBe(4);
    expect(nextRung(3, 'right', false, phrase)).toBe(4);
    expect(nextRung(4, 'right', false, phrase)).toBe(4);
    expect(nextRung(4, 'wrong', false, phrase)).toBe(2);
    expect(nextRung(3, 'wrong', false, phrase)).toBe(2);
  });

  it('scores a right after help without promoting, and still demotes a wrong', () => {
    expect(nextRung(2, 'right', true, 'advocate')).toBe(2);
    expect(nextRung(2, 'wrong', true, 'advocate')).toBe(1);
  });

  it('reads a missing rung as chips and accepts rung 4', () => {
    expect(asRung(undefined)).toBe(1);
    expect(asRung(2)).toBe(2);
    expect(asRung(4)).toBe(4);
    expect(asRung(5)).toBe(1);
  });

  it('shows stored rung 4 as Level 5', () => {
    expect(displayLevel(3)).toBe(3);
    expect(displayLevel(4)).toBe(5);
  });

  it('bumps phrase cards from rung 3 to 4 on migration read', () => {
    expect(rungAfterPhraseMigration(3, 'publicly support')).toBe(4);
    expect(rungAfterPhraseMigration(3, 'advocate')).toBe(3);
  });

  it('picks the three same-deck answers closest in length', () => {
    const scaffold = scaffoldFor({
      rung: 1,
      answer: 'advocate',
      pool,
      cardId: 'card-1',
      mode: 'recall',
    });
    expect(scaffold.kind).toBe('chips');
    if (scaffold.kind !== 'chips') {
      return;
    }
    expect(new Set(scaffold.options)).toEqual(new Set(['advocate', 'advise', 'advance', 'adverse']));
    expect(scaffoldFor({ rung: 1, answer: 'advocate', pool, cardId: 'card-1', mode: 'recall' })).toEqual(scaffold);
  });

  it('uses a longer answer when the deck has nothing closer', () => {
    const longPool = ['advocate', 'one long definition', 'two long definition', 'three long definition'];
    const scaffold = scaffoldFor({
      rung: 1,
      answer: 'advocate',
      pool: longPool,
      cardId: 'card-1',
      mode: 'recall',
    });
    expect(scaffold.kind).toBe('chips');
    if (scaffold.kind !== 'chips') {
      return;
    }
    expect(scaffold.options).toContain('advocate');
    expect(scaffold.options).toHaveLength(4);
    expect(scaffold.options.filter((option) => option !== 'advocate').every((option) => option.includes('long'))).toBe(
      true,
    );
  });

  it('falls through when the deck cannot fill chips or tiles', () => {
    expect(
      scaffoldFor({ rung: 1, answer: 'advocate', pool: ['advocate', 'advise'], cardId: 'card-1', mode: 'recall' }).kind,
    ).toBe('type');
    expect(
      scaffoldFor({ rung: 1, answer: 'publicly support', pool: ['publicly support'], cardId: 'card-1', mode: 'recall' })
        .kind,
    ).toBe('tiles');
    expect(
      scaffoldFor({ rung: 2, answer: 'advocate', pool, cardId: 'card-1', mode: 'recall' }).kind,
    ).toBe('type');
    expect(scaffoldFor({ rung: 3, answer: 'advocate', pool, cardId: 'card-1', mode: 'recall' }).kind).toBe('type');
    expect(scaffoldFor({ rung: 1, answer: 'advocate', pool, cardId: 'card-1', mode: 'spelling' }).kind).toBe('type');
  });

  it('splits an example on ___ for cloze', () => {
    expect(clozeFromExample('A clear example can ___ the main argument.')).toEqual({
      before: 'A clear example can ',
      after: ' the main argument.',
    });
    expect(findClozeExample({ sense: 'x', example: 'Several residents ___ for a later bus.' }, ['sense', 'example'], 'headword')).toBe(
      'Several residents ___ for a later bus.',
    );
  });

  it('gaps the summary so level 2 drags and level 3 types the missing word', () => {
    expect(summaryCloze('publicly support a proposal', 'advocate')).toEqual({
      before: 'publicly ',
      after: ' a proposal',
      word: 'support',
    });
    expect(summaryCloze('make up for a loss', 'compensate')?.word).toBe('loss');

    const tiles = scaffoldFor({
      rung: 2,
      answer: 'advocate',
      pool,
      cardId: 'card-cloze',
      mode: 'recall',
      prompt: 'publicly support a proposal',
      promptPool: ['weaken something gradually', 'deal with a problem directly'],
    });
    expect(tiles.kind).toBe('cloze-tiles');
    if (tiles.kind !== 'cloze-tiles') {
      return;
    }
    expect(tiles.before).toBe('publicly ');
    expect(tiles.after).toBe(' a proposal');
    expect(tiles.answer).toBe('support');
    expect(tiles.bank).toContain('support');
    expect(tiles.caption).toBe('advocate');

    const typed = scaffoldFor({
      rung: 3,
      answer: 'advocate',
      pool,
      cardId: 'card-cloze',
      mode: 'recall',
      prompt: 'publicly support a proposal',
    });
    expect(typed).toMatchObject({
      kind: 'cloze-type',
      before: 'publicly ',
      after: ' a proposal',
      answer: 'support',
      phrase: false,
      caption: 'advocate',
    });
  });

  it('marks phrase type scaffolds and keeps single-word type at rung 3', () => {
    const single = scaffoldFor({ rung: 3, answer: 'advocate', pool, cardId: 'card-1', mode: 'recall' });
    expect(single).toEqual({ kind: 'type', answer: 'advocate', phrase: false });
    const phrase = scaffoldFor({ rung: 4, answer: 'publicly support', pool, cardId: 'card-1', mode: 'recall' });
    expect(phrase).toEqual({ kind: 'type', answer: 'publicly support', phrase: true });
  });

  it('hides about half the words and adds one similar-length distractor from the deck', () => {
    const scaffold = scaffoldFor({
      rung: 2,
      answer: 'publicly support a proposal',
      pool: ['publicly support a proposal', 'weaken something gradually', 'cause'],
      cardId: 'card-tiles',
      mode: 'recall',
    });
    expect(scaffold.kind).toBe('tiles');
    if (scaffold.kind !== 'tiles') {
      return;
    }
    expect(scaffold.hidden).toHaveLength(2);
    const hiddenWords = scaffold.hidden.map((index) => scaffold.tokens[index]);
    for (const word of hiddenWords) {
      expect(scaffold.bank).toContain(word);
    }
    const extras = scaffold.bank.filter((word) => !scaffold.tokens.some((token) => token.toLowerCase() === word.toLowerCase()));
    expect(extras).toHaveLength(1);
    const extra = extras[0] ?? '';
    const distance = (word: string) => Math.min(...hiddenWords.map((hidden) => Math.abs(hidden.length - word.length)));
    const candidates = ['weaken', 'something', 'gradually', 'cause'];
    const best = Math.min(...candidates.map(distance));
    expect(distance(extra)).toBe(best);
    expect(
      scaffoldFor({
        rung: 2,
        answer: 'publicly support a proposal',
        pool: ['publicly support a proposal', 'weaken something gradually', 'cause'],
        cardId: 'card-tiles',
        mode: 'recall',
      }),
    ).toEqual(scaffold);
  });

  it('narrows chips to the answer and the first distractor', () => {
    expect(hintedChips(['adverse', 'advocate', 'advise', 'advance'], 'advocate')).toEqual(['adverse', 'advocate']);
  });

  it('fills the first empty tile with the correct word', () => {
    expect(
      nextTileHint(['publicly', 'support', 'a', 'proposal'], [1, 3], ['publicly', null, 'a', null]),
    ).toEqual({ index: 1, word: 'support' });
    expect(nextTileHint(['publicly', 'support'], [1], ['publicly', 'support'])).toBeNull();
  });
});

describe('fields', () => {
  const recipe = { promptField: 'sense', answerField: 'headword', mode: 'recall' as const };

  it('adds a field and rejects a duplicate name', () => {
    const added = addField(['headword', 'sense', 'example'], ' part of speech ');
    expect(added.ok && added.fields).toEqual(['headword', 'sense', 'example', 'part of speech']);
    expect(addField(['headword'], 'Headword').ok).toBe(false);
  });

  it('reorders fields and keeps at least one', () => {
    expect(moveField(['headword', 'sense', 'example'], 'example', -1)).toEqual([
      'headword',
      'example',
      'sense',
    ]);
    expect(removeField(['headword'], 'headword')).toEqual({
      ok: false,
      error: 'A deck keeps at least one field.',
    });
  });

  it('locks face headings from remove and extra-only moves', () => {
    expect(removeField(['headword', 'sense', 'example'], 'sense', recipe)).toEqual({
      ok: false,
      error: 'Front and Back each keep a heading field.',
    });
    expect(moveExtraField(['headword', 'sense', 'example', 'paper'], recipe, 'sense', 1)).toEqual([
      'headword',
      'sense',
      'example',
      'paper',
    ]);
    expect(moveExtraField(['headword', 'sense', 'example', 'paper'], recipe, 'example', 1)).toEqual([
      'headword',
      'sense',
      'paper',
      'example',
    ]);
  });

  it('renames a field and remaps the recipe', () => {
    const renamed = renameField(['headword', 'sense', 'example'], recipe, 'sense', 'prompt');
    expect(renamed).toEqual({
      ok: true,
      fields: ['headword', 'prompt', 'example'],
      to: 'prompt',
      recipe: { promptField: 'prompt', answerField: 'headword', mode: 'recall' },
    });
  });

  it('points the recipe at fields that still exist', () => {
    expect(recipeForFields(['example', 'headword'], DEFAULT_RECIPE)).toEqual({
      promptField: 'example',
      answerField: 'headword',
      mode: 'recall',
    });
  });
});
