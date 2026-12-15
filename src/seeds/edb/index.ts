// Theme seeds built from the curriculum wordlist. The seeds screen imports this module.
import type { SeedList } from '../types';
import { cards as scienceCards } from './science';
import { cards as societyCards } from './society';
import { cards as fictionCards } from './fiction';
import { cards as schoolCards } from './school';
import { cards as workCards } from './work';
import { cards as travelCards } from './travel';
import { cards as timeCards } from './time';
import { cards as cultureCards } from './culture';
import { cards as homeCards } from './home';
import { cards as describingCards } from './describing';

const FIELDS = ['word', 'pos', 'meaning', 'example', 'related words', 'pair', 'level'];
const RECIPE = { promptField: 'meaning', answerField: 'word', mode: 'recall' as const };
const DISCLAIMER =
  'Original study cards based on the curriculum wordlist. Meanings are short traditional Chinese glosses. English examples and pairs are original. This is not an official or endorsed pack.';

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
  pack("seed-edb-society", "Society", "Law, government, history, and public life.", societyCards),
  pack("seed-edb-fiction", "Fiction", "Belief, myth, imagination, and stories beyond ordinary life.", fictionCards),
  pack("seed-edb-school", "School and learning", "Classroom language, study habits, and the work of learning.", schoolCards),
  pack("seed-edb-work", "Work", "Jobs, organisations, money, media, and tools of working life.", workCards),
  pack("seed-edb-travel", "Travel and leisure", "Food, clothes, sport, music, journeys, and free time.", travelCards),
  pack("seed-edb-time", "Time and places", "Places, directions, dates, schedules, and the language of location.", timeCards),
  pack("seed-edb-culture", "People and cultures", "People, relationships, feelings, the body, and social life.", cultureCards),
  pack("seed-edb-home", "Home, health and safety", "Home life, illness, hygiene, accidents, and staying safe.", homeCards),
  pack("seed-edb-describing", "Describing things", "Materials, measures, shapes, colours, quality, and condition.", describingCards),
];
