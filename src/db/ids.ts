// Deck, card, and attempt ids. The route param "new" is an insert sentinel in saveCard, not an id from here.

import * as Crypto from 'expo-crypto';

export function createId(): string {
  return Crypto.randomUUID();
}
