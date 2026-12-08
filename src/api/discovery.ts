// Public discovery. Screens call this module. With no EXPO_PUBLIC_FOLIO_API the calls no-op
// and Search keeps its offline copy.

import { parseFolioJson, toFolioJson, type Deck } from '@/domain';

export type PublicDeckHit = {
  id: string;
  title: string;
  cardCount: number;
  coverUrl: string | null;
  tags: string[];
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
  const response = await fetch(`${baseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`Discovery ${response.status}`);
  }
  return response;
}

export async function searchPublicDecks(query: string, tag?: string): Promise<PublicDeckHit[]> {
  if (!discoveryConfigured()) {
    return [];
  }
  const params = new URLSearchParams();
  if (query.trim()) {
    params.set('q', query.trim());
  }
  if (tag) {
    params.set('tag', tag);
  }
  const response = await request(`/v1/decks?${params.toString()}`);
  const body = (await response.json()) as { decks?: PublicDeckHit[] };
  return Array.isArray(body.decks) ? body.decks : [];
}

export async function fetchPublicDeck(id: string): Promise<Deck> {
  const response = await request(`/v1/decks/${encodeURIComponent(id)}`);
  return parseFolioJson(await response.text());
}

export async function publishDeck(deck: Deck): Promise<void> {
  if (!discoveryConfigured() || deck.visibility !== 'public') {
    return;
  }
  await request('/v1/decks', { method: 'POST', body: toFolioJson(deck) });
}

export async function unpublishDeck(id: string): Promise<void> {
  if (!discoveryConfigured()) {
    return;
  }
  await request(`/v1/decks/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function recordStudy(deckId: string, stats: { reviewed: number; mastered: number }): Promise<void> {
  if (!discoveryConfigured() || stats.reviewed <= 0) {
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
