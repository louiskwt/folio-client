// Theme seeds built from the curriculum wordlist. The seeds screen imports this module.
import type { SeedList } from '../types';
import { cards as scienceCards } from './science';
import { cards as politicsCards } from './politics';
import { cards as fantasyCards } from './fantasy';
import { cards as schoolCards } from './school';
import { cards as workCards } from './work';
import { cards as travelCards } from './travel';
import { cards as timeCards } from './time';
import { cards as societyCards } from './society';
import { cards as homeCards } from './home';
import { cards as describingCards } from './describing';

const FIELDS = ['word', 'meaning', 'example', 'related words', 'pair', 'level'];
const RECIPE = { promptField: 'meaning', answerField: 'word', mode: 'recall' as const };
const DISCLAIMER =
  'Original study cards based on the curriculum wordlist. English meanings, examples, and pairs are original. Each meaning also has a short traditional Chinese gloss. This is not an official or endorsed pack.';

function pack(
  id: string,
  title: string,
  summary: string,
  cards: Record<string, string>[],
): SeedList {
  return {
    id,
    title,
    summary,
    disclaimer: DISCLAIMER,
    fields: FIELDS,
    recipe: RECIPE,
    cards: cards.map((values) => ({ values })),
  };
}

export const edbThemeSeeds: SeedList[] = [
  pack("seed-edb-science", "Science", "Living things, materials, nature, and how the physical world works.", scienceCards),
  pack("seed-edb-politics", "Politics", "Law, government, history, and public life.", politicsCards),
  pack("seed-edb-fantasy", "Spiritual and fantasy", "Belief, myth, imagination, and stories beyond ordinary life.", fantasyCards),
  pack("seed-edb-school", "School and learning", "Classroom language, study habits, and the work of learning.", schoolCards),
  pack("seed-edb-work", "Work", "Jobs, organisations, money, media, and tools of working life.", workCards),
  pack("seed-edb-travel", "Travel and leisure", "Food, clothes, sport, music, journeys, and free time.", travelCards),
  pack("seed-edb-time", "Time and places", "Places, directions, dates, schedules, and the language of location.", timeCards),
  pack("seed-edb-society", "Society and people", "People, relationships, feelings, the body, and social life.", societyCards),
  pack("seed-edb-home", "Home, health and safety", "Home life, illness, hygiene, accidents, and staying safe.", homeCards),
  pack("seed-edb-describing", "Describing things", "Materials, measures, shapes, colours, quality, and condition.", describingCards),
];
