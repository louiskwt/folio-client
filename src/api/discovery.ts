// Public catalog. Screens call this module. With no EXPO_PUBLIC_FOLIO_API the calls no-op.
// A signed-in bearer token is sent when one is stored. A 401 clears that session.

import { getExportDeck, listDecks } from '@/db/decks';
import { parseFolioJson, toFolioJson, type Deck } from '@/domain';

import { clearSession, readToken } from './session';

let catalogWrite: Promise<void> = Promise.resolve();

export class DiscoveryError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`Discovery ${status}`);
    this.status = status;
  }
}

export type PublicDeckHit = {
  id: string;
  title: string;
  cardCount: number;
  coverUrl: string | null;
  tags: string[];
  creator?: string;
};

export type PublicDeckDetail = {
  deck: Deck;
  creator: string | null;
};

export type DeckStats = {
  learners: number;
  reviewed: number;
  mastered: number;
};

function baseUrl(): string {
  const value = process.env.EXPO_PUBLIC_FOLIO_API ?? '';
  return value.replace(/\/$/, '');
}

export function discoveryConfigured(): boolean {
  return baseUrl().length > 0;
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const token = await readToken();
  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (response.status === 401) {
    await clearSession();
  }
  if (!response.ok) {
    throw new DiscoveryError(response.status);
  }
  return response;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function readCreator(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const creator = value.trim();
  return creator.length > 0 ? creator : null;
}

function readHit(value: unknown): PublicDeckHit | null {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.title !== 'string') {
    return null;
  }
  const tags: string[] = [];
  if (Array.isArray(value.tags)) {
    for (const tag of value.tags) {
      if (typeof tag === 'string' && tag.length > 0) {
        tags.push(tag);
      }
    }
  }
  const creator = readCreator(value.creator);
  return {
    id: value.id,
    title: value.title,
    cardCount: typeof value.cardCount === 'number' && Number.isFinite(value.cardCount) ? value.cardCount : 0,
    coverUrl: typeof value.coverUrl === 'string' && value.coverUrl.length > 0 ? value.coverUrl : null,
    tags,
    ...(creator ? { creator } : {}),
  };
}

export async function searchPublicDecks(query: string, tag?: string): Promise<PublicDeckHit[]> {
  if (!discoveryConfigured()) {
    return [];
  }
  const params = new URLSearchParams();
  const q = query.trim();
  if (q) {
    params.set('q', q);
  }
  if (tag) {
    params.set('tag', tag);
  }
  const response = await request(`/v1/decks?${params.toString()}`);
  const body = (await response.json()) as { decks?: unknown };
  if (!Array.isArray(body.decks)) {
    return [];
  }
  const hits: PublicDeckHit[] = [];
  for (const item of body.decks) {
    const hit = readHit(item);
    if (hit) {
      hits.push(hit);
    }
  }
  return hits;
}

function creatorFromFolio(source: string): string | null {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    return null;
  }
  if (!isRecord(data)) {
    return null;
  }
  const body = data.version === 1 ? data.piece : data.deck;
  if (!isRecord(body)) {
    return null;
  }
  return readCreator(body.creator);
}

export async function fetchPublicDeck(id: string): Promise<PublicDeckDetail> {
  const response = await request(`/v1/decks/${encodeURIComponent(id)}`);
  const text = await response.text();
  const deck = parseFolioJson(text);
  deck.attempts = [];
  deck.targets = [];
  return { deck, creator: creatorFromFolio(text) };
}

function enqueue(work: () => Promise<void>): void {
  catalogWrite = catalogWrite.then(work, work);
}

export function whenCatalogQuiet(): Promise<void> {
  return catalogWrite;
}

export function syncPublicDeck(deckId: string): void {
  if (!discoveryConfigured()) {
    return;
  }
  enqueue(async () => {
    const deck = getExportDeck(deckId);
    if (!deck || deck.visibility !== 'public') {
      return;
    }
    try {
      await publishDeck(deck);
    } catch {
      // The phone already has the deck. Search lists whatever the catalog stored.
    }
  });
}

export function syncLocalPublicDecks(): void {
  for (const deck of listDecks()) {
    if (deck.visibility === 'public') {
      syncPublicDeck(deck.id);
    }
  }
}

export function syncRemovedDeck(deckId: string): void {
  if (!discoveryConfigured()) {
    return;
  }
  enqueue(async () => {
    try {
      await unpublishDeck(deckId);
    } catch {
      // The deck is already gone on the phone.
    }
  });
}

export async function publishDeck(deck: Deck): Promise<void> {
  if (!discoveryConfigured() || deck.visibility !== 'public' || !(await readToken())) {
    return;
  }
  await request('/v1/decks', { method: 'POST', body: toFolioJson(deck) });
}

export async function unpublishDeck(id: string): Promise<void> {
  if (!discoveryConfigured() || !(await readToken())) {
    return;
  }
  await request(`/v1/decks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function recordStudy(deckId: string, stats: { reviewed: number; mastered: number }): Promise<void> {
  if (!discoveryConfigured() || stats.reviewed <= 0 || !(await readToken())) {
    return;
  }
  const day = new Date().toISOString().slice(0, 10);
  await request(`/v1/decks/${encodeURIComponent(deckId)}/study`, {
    method: 'POST',
    body: JSON.stringify({ day, reviewed: stats.reviewed, mastered: stats.mastered }),
  });
}

export async function deckStats(deckId: string): Promise<DeckStats | null> {
  if (!discoveryConfigured()) {
    return null;
  }
  const response = await request(`/v1/decks/${encodeURIComponent(deckId)}/stats`);
  const body = (await response.json()) as Partial<DeckStats>;
  return {
    learners: body.learners ?? 0,
    reviewed: body.reviewed ?? 0,
    mastered: body.mastered ?? 0,
  };
}
