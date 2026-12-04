// Scoring for one response. src/app/deck/[id]/session.tsx records the verdict this returns.
// Recall and spelling both use checkResponse. spellingMask is only the on-screen hint of how many characters to type.

import type { Recipe, Verdict } from './types';

export type CheckResult =
  | { ok: false; reason: 'empty' | 'same-field' }
  | { ok: true; verdict: Exclude<Verdict, 'shown'>; expected: string };

export function recipeIsPracticable(recipe: Recipe): boolean {
  return (
    recipe.promptField.length > 0 &&
    recipe.answerField.length > 0 &&
    recipe.promptField !== recipe.answerField
  );
}

export function checkResponse(draft: string, expected: string, recipe: Recipe): CheckResult {
  if (!recipeIsPracticable(recipe)) {
    return { ok: false, reason: 'same-field' };
  }
  if (!draft.trim()) {
    return { ok: false, reason: 'empty' };
  }
  // Trim and ignore case. Spelling does not add a second, stricter check.
  const matched = draft.trim().toLowerCase() === expected.trim().toLowerCase();
  return { ok: true, verdict: matched ? 'right' : 'wrong', expected };
}

export function spellingMask(expected: string): string {
  return Array.from(expected)
    .map((character) => (character === ' ' ? ' ' : '·'))
    .join('');
}

export function sessionHint(mode: Recipe['mode']): string {
  return mode === 'spelling'
    ? 'Spelling checks the answer field, letter for letter.'
    : 'Recall shows the prompt field and checks the answer field.';
}
