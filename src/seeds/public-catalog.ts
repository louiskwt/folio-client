// Public theme decks every install can open. Card text stays in the theme modules,
// so Home can list these without loading the cards.

export type PublicDeckSummary = {
  id: string;
  title: string;
  summary: string;
  cardCount: number;
  visibility: 'public';
};

export const publicThemeDecks: PublicDeckSummary[] = [
  {
    id: 'seed-edb-science',
    title: 'Science',
    summary: 'Living things, materials, nature, and how the physical world works.',
    cardCount: 401,
    visibility: 'public',
  },
  {
    id: 'seed-edb-politics',
    title: 'Politics',
    summary: 'Law, government, history, and public life.',
    cardCount: 204,
    visibility: 'public',
  },
  {
    id: 'seed-edb-fantasy',
    title: 'Spiritual and fantasy',
    summary: 'Belief, myth, imagination, and stories beyond ordinary life.',
    cardCount: 176,
    visibility: 'public',
  },
  {
    id: 'seed-edb-school',
    title: 'School and learning',
    summary: 'Classroom language, study habits, and the work of learning.',
    cardCount: 359,
    visibility: 'public',
  },
  {
    id: 'seed-edb-work',
    title: 'Work',
    summary: 'Jobs, organisations, money, media, and tools of working life.',
    cardCount: 221,
    visibility: 'public',
  },
  {
    id: 'seed-edb-travel',
    title: 'Travel and leisure',
    summary: 'Food, clothes, sport, music, journeys, and free time.',
    cardCount: 415,
    visibility: 'public',
  },
  {
    id: 'seed-edb-time',
    title: 'Time and places',
    summary: 'Places, directions, dates, schedules, and the language of location.',
    cardCount: 246,
    visibility: 'public',
  },
  {
    id: 'seed-edb-society',
    title: 'Society and people',
    summary: 'People, relationships, feelings, the body, and social life.',
    cardCount: 453,
    visibility: 'public',
  },
  {
    id: 'seed-edb-home',
    title: 'Home, health and safety',
    summary: 'Home life, illness, hygiene, accidents, and staying safe.',
    cardCount: 274,
    visibility: 'public',
  },
  {
    id: 'seed-edb-describing',
    title: 'Describing things',
    summary: 'Materials, measures, shapes, colours, quality, and condition.',
    cardCount: 247,
    visibility: 'public',
  },
];
