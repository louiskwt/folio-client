import type { Recipe } from '@/domain/types';

export type SeedList = {
  id: string;
  title: string;
  summary: string;
  disclaimer: string;
  fields: string[];
  recipe: Recipe;
  rows: { cells: Record<string, string> }[];
};
