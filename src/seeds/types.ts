// A seed is compiled into the app. remixSeed copies it into folio.db and stores this id and title on the deck as parent.
// The copy is then independent: editing the deck leaves this module alone, and editing the module leaves existing copies alone.

import type { Recipe } from '@/domain/types';

export type SeedList = {
  id: string;
  title: string;
  summary: string;
  disclaimer: string;
  fields: string[];
  recipe: Recipe;
  cards: { values: Record<string, string> }[];
};
