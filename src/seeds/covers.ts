// Catalog stills for bundled seeds. Keyed by seed id; DeckTile falls back here when cover_uri is null.
import type { ImageSource } from 'expo-image';

import type { CoverTone } from '@/domain';

export type SeedCover = {
  source: ImageSource;
  tone: CoverTone;
};

const seedCovers = new Map<string, SeedCover>([
  ['seed-edb-science', { source: require('../../assets/covers/science.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-society', { source: require('../../assets/covers/society.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-fiction', { source: require('../../assets/covers/fiction.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-school', { source: require('../../assets/covers/school.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-work', { source: require('../../assets/covers/work.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-travel', { source: require('../../assets/covers/travel.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-time', { source: require('../../assets/covers/time.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-culture', { source: require('../../assets/covers/culture.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-home', { source: require('../../assets/covers/home.jpg'), tone: '#f3f4f1' }],
  ['seed-edb-describing', { source: require('../../assets/covers/describing.jpg'), tone: '#f3f4f1' }],
  [
    'seed-hkdse-english-paper-2-writing',
    { source: require('../../assets/covers/hkdse-writing.jpg'), tone: '#f3f4f1' },
  ],
]);

export function coverForSeed(id: string | null | undefined): SeedCover | null {
  if (!id) {
    return null;
  }
  return seedCovers.get(id) ?? null;
}
