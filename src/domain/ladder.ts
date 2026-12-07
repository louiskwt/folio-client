// The rung stored on a card is the target. The showing can be an easier widget when
// the answer cannot support chips or tiles. Distractors are other answers in the same deck.

import type { Mode, Rung } from './types';

export type Scaffold =
  | { kind: 'chips'; options: string[]; answer: string }
  | { kind: 'tiles'; tokens: string[]; hidden: number[]; bank: string[]; answer: string }
  | { kind: 'type'; answer: string };

export function asRung(value: unknown): Rung {
  if (value === 1 || value === 2 || value === 3) {
    return value;
  }
  return 1;
}

export function nextRung(rung: Rung, verdict: 'right' | 'wrong', assisted: boolean): Rung {
  if (verdict === 'wrong') {
    return rung === 1 ? 1 : ((rung - 1) as Rung);
  }
  if (assisted || rung === 3) {
    return rung;
  }
  return (rung + 1) as Rung;
}

export function scaffoldFor(input: {
  rung: Rung;
  answer: string;
  pool: readonly string[];
  cardId: string;
  mode: Mode;
}): Scaffold {
  const answer = input.answer;
  if (input.mode === 'spelling' || input.rung === 3) {
    return { kind: 'type', answer };
  }
  if (input.rung === 2) {
    return tilesOrType(answer, input.pool, input.cardId);
  }
  const options = chipOptions(answer, input.pool, input.cardId);
  if (options) {
    return { kind: 'chips', options, answer };
  }
  return tilesOrType(answer, input.pool, input.cardId);
}

export function hintedChips(options: readonly string[], answer: string): string[] {
  const key = answer.trim().toLowerCase();
  const kept: string[] = [];
  let distractor = false;
  for (const option of options) {
    if (option.trim().toLowerCase() === key) {
      kept.push(option);
    } else if (!distractor) {
      distractor = true;
      kept.push(option);
    }
  }
  return kept;
}

export function nextTileHint(
  tokens: readonly string[],
  hidden: readonly number[],
  placed: readonly (string | null)[],
): { index: number; word: string } | null {
  for (const index of hidden) {
    if (!placed[index]) {
      const word = tokens[index];
      if (word) {
        return { index, word };
      }
    }
  }
  return null;
}

function tilesOrType(answer: string, pool: readonly string[], cardId: string): Scaffold {
  const tokens = tokensOf(answer);
  if (tokens.length < 2) {
    return { kind: 'type', answer };
  }
  const hidden = hiddenIndices(tokens.length, cardId);
  const hiddenWords = hidden.map((index) => tokens[index] ?? '');
  const distractor = tileDistractor(tokens, pool, cardId, hiddenWords);
  const bankWords = distractor ? [...hiddenWords, distractor] : hiddenWords;
  return {
    kind: 'tiles',
    tokens,
    hidden,
    bank: stableOrder(bankWords, cardId, 'bank'),
    answer,
  };
}

function chipOptions(answer: string, pool: readonly string[], cardId: string): string[] | null {
  const target = answer.trim();
  if (!target) {
    return null;
  }
  const key = target.toLowerCase();
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const raw of pool) {
    const text = raw.trim();
    if (!text) {
      continue;
    }
    const folded = text.toLowerCase();
    if (folded === key || seen.has(folded)) {
      continue;
    }
    seen.add(folded);
    candidates.push(text);
  }
  if (candidates.length < 3) {
    return null;
  }
  const targetLength = target.length;
  candidates.sort((left, right) => {
    const distance = Math.abs(left.length - targetLength) - Math.abs(right.length - targetLength);
    if (distance !== 0) {
      return distance;
    }
    return compareStable(cardId, left, right);
  });
  const picked = candidates.slice(0, 3);
  return stableOrder([target, ...picked], cardId, 'chip');
}

function tileDistractor(
  answerTokens: readonly string[],
  pool: readonly string[],
  cardId: string,
  hiddenWords: readonly string[],
): string | null {
  if (hiddenWords.length === 0) {
    return null;
  }
  const used = new Set(answerTokens.map((token) => token.toLowerCase()));
  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const raw of pool) {
    for (const token of tokensOf(raw)) {
      const folded = token.toLowerCase();
      if (used.has(folded) || seen.has(folded)) {
        continue;
      }
      seen.add(folded);
      candidates.push(token);
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((left, right) => {
    const distance = lengthDistance(left, hiddenWords) - lengthDistance(right, hiddenWords);
    if (distance !== 0) {
      return distance;
    }
    return compareStable(cardId, left, right);
  });
  return candidates[0] ?? null;
}

function lengthDistance(token: string, hiddenWords: readonly string[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const word of hiddenWords) {
    const distance = Math.abs(token.length - word.length);
    if (distance < best) {
      best = distance;
    }
  }
  return best;
}

function tokensOf(answer: string): string[] {
  const trimmed = answer.trim();
  if (!trimmed) {
    return [];
  }
  return trimmed.split(/\s+/);
}

function hiddenIndices(count: number, cardId: string): number[] {
  const hideCount = Math.max(1, Math.floor(count / 2));
  const order = Array.from({ length: count }, (_, index) => index);
  order.sort((left, right) => hashString(`${cardId}:hide:${left}`) - hashString(`${cardId}:hide:${right}`));
  return order.slice(0, hideCount).sort((left, right) => left - right);
}

function stableOrder(items: string[], cardId: string, label: string): string[] {
  return items
    .map((item, index) => ({ item, index, hash: hashString(`${cardId}:${label}:${index}:${item}`) }))
    .sort((left, right) => left.hash - right.hash || left.index - right.index)
    .map((entry) => entry.item);
}

function compareStable(cardId: string, left: string, right: string): number {
  const distance = hashString(`${cardId}\n${left}`) - hashString(`${cardId}\n${right}`);
  if (distance !== 0) {
    return distance;
  }
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
