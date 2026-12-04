// One pass from an ordered card list into the deck index.
// order is the scan. cards is an O(1) lookup by id.

import type { Card } from './types';

export function indexCards(list: readonly Card[]): { order: string[]; cards: Map<string, Card> } {
  const order: string[] = [];
  const cards = new Map<string, Card>();
  for (const card of list) {
    order.push(card.id);
    cards.set(card.id, card);
  }
  return { order, cards };
}
