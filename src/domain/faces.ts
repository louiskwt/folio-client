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
