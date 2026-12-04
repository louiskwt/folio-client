// Rules for the ordered field names on a deck.
// src/db/decks.ts calls these and then writes the tables. Keep SQLite out of this file.

import type { Recipe } from './types';

const FIELD_NAME = /^[A-Za-z][A-Za-z0-9 ]*$/;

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

export function addField(
  fields: readonly string[],
  raw: string,
): { ok: true; fields: string[]; name: string } | { ok: false; error: string } {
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
): { ok: true; fields: string[] } | { ok: false; error: string } {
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
