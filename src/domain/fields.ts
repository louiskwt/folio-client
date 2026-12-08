// Rules for the ordered field names on a deck.
// src/db/decks.ts calls these and then writes the tables. Keep SQLite out of this file.
//
// Face headings are the recipe prompt (Front) and answer (Back). They stay on the card as the
// bold top identifier, can be renamed, and cannot be moved or removed. Extra fields reorder
// among themselves inside the global fields array without disturbing heading positions.

import type { Recipe } from './types';

const FIELD_NAME = /^[A-Za-z][A-Za-z0-9 ]*$/;

/** A card stays one idea: a few fields, each short enough to recall. */
export const MAX_FIELDS = 6;
export const MAX_WORDS = 40;
export const MAX_REFLECTION_WORDS = 400;

export function wordCount(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

export function fieldValueError(value: string): string | null {
  const count = wordCount(value);
  if (count > MAX_WORDS) {
    return `Keep this field to ${MAX_WORDS} words (${count} now).`;
  }
  return null;
}

export function cardValuesError(values: Record<string, string>): string | null {
  for (const [field, value] of Object.entries(values)) {
    const error = fieldValueError(value);
    if (error) {
      return `${field}: ${error}`;
    }
  }
  return null;
}

export function reflectionError(value: string): string | null {
  const count = wordCount(value);
  if (count > MAX_REFLECTION_WORDS) {
    return `Keep a reflection to ${MAX_REFLECTION_WORDS} words (${count} now).`;
  }
  return null;
}

export function validateFieldName(raw: string, fields: readonly string[]): string | null {
  const name = raw.trim();
  if (!name) {
    return 'Enter a field name.';
  }
  if (!FIELD_NAME.test(name)) {
    return 'Use letters, numbers, and spaces, starting with a letter.';
  }
  if (fields.some((field) => field.toLowerCase() === name.toLowerCase())) {
    return 'That field is already on this deck.';
  }
  return null;
}

export function isFaceHeading(recipe: Recipe, name: string): boolean {
  return name === recipe.promptField || name === recipe.answerField;
}

export function addField(
  fields: readonly string[],
  raw: string,
): { ok: true; fields: string[]; name: string } | { ok: false; error: string } {
  if (fields.length >= MAX_FIELDS) {
    return { ok: false, error: `A deck keeps up to ${MAX_FIELDS} fields.` };
  }
  const error = validateFieldName(raw, fields);
  if (error) {
    return { ok: false, error };
  }
  const name = raw.trim();
  return { ok: true, fields: [...fields, name], name };
}

export function removeField(
  fields: readonly string[],
  name: string,
  recipe?: Recipe,
): { ok: true; fields: string[] } | { ok: false; error: string } {
  if (recipe && isFaceHeading(recipe, name)) {
    return { ok: false, error: 'Front and Back each keep a heading field.' };
  }
  if (fields.length <= 1) {
    return { ok: false, error: 'A deck keeps at least one field.' };
  }
  if (!fields.includes(name)) {
    return { ok: false, error: 'That field is not on this deck.' };
  }
  return { ok: true, fields: fields.filter((field) => field !== name) };
}

export function moveField(fields: readonly string[], name: string, direction: -1 | 1): string[] {
  const index = fields.indexOf(name);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= fields.length) {
    return [...fields];
  }
  const next = [...fields];
  const item = next[index];
  if (item === undefined) {
    return [...fields];
  }
  next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

/** Reorder an extra field among extras only; face headings stay put. */
export function moveExtraField(
  fields: readonly string[],
  recipe: Recipe,
  name: string,
  direction: -1 | 1,
): string[] {
  if (isFaceHeading(recipe, name)) {
    return [...fields];
  }
  const extras = fields.filter((field) => !isFaceHeading(recipe, field));
  const index = extras.indexOf(name);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= extras.length) {
    return [...fields];
  }
  const nextExtras = [...extras];
  const item = nextExtras[index];
  if (item === undefined) {
    return [...fields];
  }
  nextExtras.splice(index, 1);
  nextExtras.splice(target, 0, item);
  let extraIndex = 0;
  return fields.map((field) => (isFaceHeading(recipe, field) ? field : nextExtras[extraIndex++]!));
}

/** Replace extras with a new order; headings keep their indices. */
export function reorderExtraFields(
  fields: readonly string[],
  recipe: Recipe,
  orderedExtras: readonly string[],
): string[] {
  const currentExtras = fields.filter((field) => !isFaceHeading(recipe, field));
  if (
    orderedExtras.length !== currentExtras.length ||
    orderedExtras.some((name) => !currentExtras.includes(name))
  ) {
    return [...fields];
  }
  let extraIndex = 0;
  return fields.map((field) =>
    isFaceHeading(recipe, field) ? field : orderedExtras[extraIndex++]!,
  );
}

export function renameField(
  fields: readonly string[],
  recipe: Recipe,
  from: string,
  raw: string,
): { ok: true; fields: string[]; recipe: Recipe; to: string } | { ok: false; error: string } {
  if (!fields.includes(from)) {
    return { ok: false, error: 'That field is not on this deck.' };
  }
  const trimmed = raw.trim();
  if (trimmed === from) {
    return { ok: true, fields: [...fields], recipe, to: from };
  }
  const error = validateFieldName(
    trimmed,
    fields.filter((field) => field !== from),
  );
  if (error) {
    return { ok: false, error };
  }
  const nextFields = fields.map((field) => (field === from ? trimmed : field));
  return {
    ok: true,
    fields: nextFields,
    to: trimmed,
    recipe: {
      ...recipe,
      promptField: recipe.promptField === from ? trimmed : recipe.promptField,
      answerField: recipe.answerField === from ? trimmed : recipe.answerField,
    },
  };
}

export function renameValues(
  values: Record<string, string>,
  from: string,
  to: string,
): Record<string, string> {
  if (from === to) {
    return { ...values };
  }
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    next[key === from ? to : key] = value;
  }
  if (!(to in next)) {
    next[to] = '';
  }
  return next;
}

export function recipeForFields(fields: readonly string[], recipe: Recipe): Recipe {
  if (fields.includes(recipe.promptField) && fields.includes(recipe.answerField)) {
    return recipe;
  }
  const promptField = fields[0] ?? '';
  const answerField = fields.find((field) => field !== promptField) ?? promptField;
  return { ...recipe, promptField, answerField };
}

export function valuesForFields(
  values: Record<string, string>,
  fields: readonly string[],
): Record<string, string> {
  const next: Record<string, string> = {};
  for (const field of fields) {
    next[field] = values[field] ?? '';
  }
  return next;
}

export function cardPreview(values: Record<string, string>, fields: readonly string[]): string {
  for (const field of fields) {
    const value = values[field]?.replace(/\s+/g, ' ').trim();
    if (value) {
      return value;
    }
  }
  return 'Empty card';
}

function tidy(value: string | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

/** The other recipe side, so a tap can turn the card the list is already showing. */
export function cardFlip(
  values: Record<string, string>,
  fields: readonly string[],
  recipe: Pick<Recipe, 'promptField' | 'answerField'>,
): { face: string; back: string } {
  const face = cardPreview(values, fields);
  const prompt = tidy(values[recipe.promptField]);
  const answer = tidy(values[recipe.answerField]);
  const back = face === answer ? prompt : face === prompt ? answer : answer || prompt;
  return { face, back: back && back !== face ? back : '—' };
}
