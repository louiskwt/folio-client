import { describe, expect, it } from 'vitest';

import { addField, moveField, recipeForFields, removeField } from './fields';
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
      error: 'A piece keeps at least one field.',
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
