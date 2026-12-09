// Front/Back are presentation over the recipe, not a third card schema.
// Front edits/shows recipe.promptField; Back edits/shows recipe.answerField.

import type { Recipe } from './types';

export type CardFace = 'front' | 'back';

export function fieldForFace(recipe: Recipe, face: CardFace): string {
  return face === 'front' ? recipe.promptField : recipe.answerField;
}

export function faceForField(recipe: Recipe, field: string): CardFace | null {
  if (field === recipe.promptField) return 'front';
  if (field === recipe.answerField) return 'back';
  return null;
}

export type FaceContent = {
  primary: string;
  secondary: string;
};

export function contentForFace(
  values: Record<string, string>,
  fields: readonly string[],
  recipe: Recipe,
  face: CardFace,
): FaceContent {
  const primaryField = fieldForFace(recipe, face);
  const primary = (values[primaryField] ?? '').trim();
  const secondaryParts: string[] = [];
  for (const field of fields) {
    if (field === primaryField) continue;
    if (face === 'front' && field === recipe.answerField) continue;
    if (face === 'back' && field === recipe.promptField) continue;
    const value = (values[field] ?? '').trim();
    if (value) secondaryParts.push(value);
  }
  return {
    primary: primary || primaryField,
    secondary: secondaryParts.join('\n\n'),
  };
}

export const RECALL_BLANK = '________';

function blankText(text: string, answer: string): string {
  const trimmed = answer.trim();
  if (trimmed.length < 2 || !text) {
    return text;
  }
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = trimmed.includes(' ') ? new RegExp(escaped, 'gi') : new RegExp(`\\b${escaped}\\b`, 'gi');
  return text.replace(pattern, '___');
}

/** Session display: the field being recalled is blank, so a flip cannot show the answer. */
export function concealRecalled(
  values: Record<string, string>,
  answerField: string,
  span: string | null,
): Record<string, string> {
  const hidden = (span ?? values[answerField] ?? '').trim();
  const next: Record<string, string> = {};
  for (const [field, value] of Object.entries(values)) {
    if (!span && field === answerField) {
      next[field] = RECALL_BLANK;
      continue;
    }
    next[field] = blankText(value, hidden);
  }
  return next;
}
