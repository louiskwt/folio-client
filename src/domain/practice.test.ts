import { describe, expect, it } from 'vitest';

import {
  addField,
  moveExtraField,
  moveField,
  recipeForFields,
  removeField,
  renameField,
} from './fields';
import { checkResponse, recipeIsPracticable, spellingMask } from './practice';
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
