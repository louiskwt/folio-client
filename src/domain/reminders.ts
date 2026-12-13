// Reminder copy and tap routing. The phone owns due times; this module never sees SQLite.

export type DueKind = 'practice' | 'review' | 'both';

export type DueSnapshot = {
  nextPracticeDue: number | null;
  nextReviewDue: number | null;
  practiceWaiting: number;
  reviewWaiting: number;
};

export type DueDeck = {
  id: string;
  practiceWaiting: number;
  reviewWaiting: number;
};

export type DueRoute =
  | { type: 'session'; deckId: string; sessionKind: 'practice' | 'review' }
  | { type: 'home' }
  | { type: 'caught-up' };

export const DEFAULT_STUDY_HOUR_MINUTES = 8 * 60;

export function reminderCopy(practiceDue: boolean, reviewDue: boolean): { kind: DueKind; body: string } | null {
  if (practiceDue && reviewDue) {
    return { kind: 'both', body: 'Practice and review are waiting' };
  }
  if (practiceDue) {
    return { kind: 'practice', body: 'Practice is ready' };
  }
  if (reviewDue) {
    return { kind: 'review', body: 'Review is ready' };
  }
  return null;
}

export function parseDueKind(value: string | undefined | null): DueKind | null {
  if (value === 'practice' || value === 'review' || value === 'both') {
    return value;
  }
  return null;
}

export function routeDueNotification(kind: DueKind, decks: readonly DueDeck[]): DueRoute {
  const wanted: DueDeck[] = [];
  for (const deck of decks) {
    if (kind === 'practice' && deck.practiceWaiting > 0) {
      wanted.push(deck);
    } else if (kind === 'review' && deck.reviewWaiting > 0) {
      wanted.push(deck);
    } else if (kind === 'both' && (deck.practiceWaiting > 0 || deck.reviewWaiting > 0)) {
      wanted.push(deck);
    }
  }
  if (wanted.length === 0) {
    return { type: 'caught-up' };
  }
  if (wanted.length > 1) {
    return { type: 'home' };
  }
  const deck = wanted[0]!;
  const sessionKind =
    kind === 'review' || (kind === 'both' && deck.practiceWaiting <= 0) ? 'review' : 'practice';
  return { type: 'session', deckId: deck.id, sessionKind };
}

export function formatStudyHour(minutes: number): string {
  const clamped = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60;
  const pad = hour < 10 ? `0${hour}` : String(hour);
  const padMin = minute < 10 ? `0${minute}` : String(minute);
  return `${pad}:${padMin}`;
}

export function shiftStudyHour(minutes: number, deltaHours: number): number {
  return ((Math.floor(minutes / 60) + deltaHours) % 24 + 24) % 24 * 60;
}

export function dueTileLabel(practiceWaiting: number, reviewWaiting: number): string | null {
  if (practiceWaiting > 0 && reviewWaiting > 0) {
    return 'Practice and review';
  }
  if (practiceWaiting > 0) {
    return 'Practice ready';
  }
  if (reviewWaiting > 0) {
    return 'Review ready';
  }
  return null;
}
