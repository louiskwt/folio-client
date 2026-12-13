import { describe, expect, it } from 'vitest';

import {
  dueTileLabel,
  formatStudyHour,
  parseDueKind,
  reminderCopy,
  routeDueNotification,
  shiftStudyHour,
} from './reminders';

describe('reminder copy', () => {
  it('stays silent when nothing is due', () => {
    expect(reminderCopy(false, false)).toBeNull();
  });

  it('names practice, review, or both', () => {
    expect(reminderCopy(true, false)).toEqual({ kind: 'practice', body: 'Practice is ready' });
    expect(reminderCopy(false, true)).toEqual({ kind: 'review', body: 'Review is ready' });
    expect(reminderCopy(true, true)).toEqual({
      kind: 'both',
      body: 'Practice and review are waiting',
    });
  });
});

describe('tap routing', () => {
  const a = { id: 'a', practiceWaiting: 3, reviewWaiting: 0 };
  const b = { id: 'b', practiceWaiting: 0, reviewWaiting: 2 };
  const c = { id: 'c', practiceWaiting: 1, reviewWaiting: 1 };

  it('opens the only matching deck', () => {
    expect(routeDueNotification('practice', [a, b])).toEqual({
      type: 'session',
      deckId: 'a',
      sessionKind: 'practice',
    });
    expect(routeDueNotification('review', [a, b])).toEqual({
      type: 'session',
      deckId: 'b',
      sessionKind: 'review',
    });
  });

  it('prefers practice when one deck has both', () => {
    expect(routeDueNotification('both', [c])).toEqual({
      type: 'session',
      deckId: 'c',
      sessionKind: 'practice',
    });
  });

  it('opens review when the only due work is review', () => {
    expect(routeDueNotification('both', [b])).toEqual({
      type: 'session',
      deckId: 'b',
      sessionKind: 'review',
    });
  });

  it('stays on Home when several decks match', () => {
    expect(routeDueNotification('both', [a, b])).toEqual({ type: 'home' });
    expect(routeDueNotification('practice', [a, { id: 'd', practiceWaiting: 1, reviewWaiting: 0 }])).toEqual({
      type: 'home',
    });
  });

  it('reports caught up when the snapshot was stale', () => {
    expect(routeDueNotification('practice', [b])).toEqual({ type: 'caught-up' });
    expect(routeDueNotification('review', [])).toEqual({ type: 'caught-up' });
  });
});

describe('hour helpers', () => {
  it('formats and wraps the study hour', () => {
    expect(formatStudyHour(480)).toBe('08:00');
    expect(formatStudyHour(0)).toBe('00:00');
    expect(shiftStudyHour(480, -1)).toBe(420);
    expect(shiftStudyHour(0, -1)).toBe(23 * 60);
    expect(shiftStudyHour(23 * 60, 1)).toBe(0);
  });

  it('parses a due payload kind', () => {
    expect(parseDueKind('review')).toBe('review');
    expect(parseDueKind('nope')).toBeNull();
  });

  it('labels a tile from waiting counts', () => {
    expect(dueTileLabel(0, 0)).toBeNull();
    expect(dueTileLabel(2, 0)).toBe('Practice ready');
    expect(dueTileLabel(0, 1)).toBe('Review ready');
    expect(dueTileLabel(1, 1)).toBe('Practice and review');
  });
});
