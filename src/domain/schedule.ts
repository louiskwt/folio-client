// Which facts are due, and what one grade does to the next due date.
// The rung ladder still chooses the scaffold. This module never sees SQLite.
// Fuzz is off so a grade has one due date the schedule screen can show.

import { createEmptyCard, fsrs, Rating, State, type Card } from 'ts-fsrs';

import type { MemoryState, Rung, Verdict } from './types';

export const PRACTICE_CAP = 8;
export const REVIEW_CAP = 20;

const DAY_MS = 86_400_000;

const scheduler = fsrs({ enable_fuzz: false });

export type GradeName = 'again' | 'hard' | 'good';

export type SessionKind = 'practice' | 'review';

export type DueTarget = {
  id: string;
  cardId: string;
  state: number;
  due: number;
  stability: number;
  lastReview: number | null;
};

const RATING: Record<GradeName, Rating> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
};

export function cardIsMastered(rung: Rung, latestVerdict: Verdict | null): boolean {
  return latestVerdict === 'right' && (rung === 3 || rung === 4);
}

export function ratingFor(verdict: 'right' | 'wrong', assisted: boolean): GradeName {
  if (verdict === 'wrong') {
    return 'again';
  }
  if (assisted) {
    return 'hard';
  }
  return 'good';
}

export function initialMemory(mastered: boolean, now: number): MemoryState {
  if (!mastered) {
    return fromCard(createEmptyCard(now));
  }
  return {
    due: now + 3 * DAY_MS,
    stability: 3,
    difficulty: 5,
    scheduledDays: 3,
    learningSteps: 0,
    reps: 1,
    lapses: 0,
    state: State.Review,
    lastReview: now,
  };
}

export function gradeMemory(memory: MemoryState, rating: GradeName, now: number): MemoryState {
  const next = scheduler.next(toCard(memory), now, RATING[rating] as 1 | 2 | 3 | 4);
  return fromCard(next.card);
}

export type ScheduleExplanation = {
  state: string;
  retrievability: number;
  againDue: number;
  hardDue: number;
  goodDue: number;
};

export function explainMemory(memory: MemoryState, now: number): ScheduleExplanation {
  const card = toCard(memory);
  const preview = scheduler.repeat(card, now);
  return {
    state: stateLabel(memory.state),
    retrievability: retrievabilityOf(card, now),
    againDue: preview[Rating.Again].card.due.getTime(),
    hardDue: preview[Rating.Hard].card.due.getTime(),
    goodDue: preview[Rating.Good].card.due.getTime(),
  };
}

export function stateLabel(state: number): string {
  if (state === State.Learning) return 'Learning';
  if (state === State.Review) return 'Review';
  if (state === State.Relearning) return 'Relearning';
  return 'New';
}

export function formatDue(due: number, now: number): string {
  const delta = due - now;
  if (delta <= 60_000) {
    return delta < -60_000 ? 'Overdue' : 'Due now';
  }
  const minutes = Math.round(delta / 60_000);
  if (minutes < 60) {
    return `In ${minutes} min`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 36) {
    return `In ${hours} hr`;
  }
  const days = Math.round(hours / 24);
  return `In ${days} day${days === 1 ? '' : 's'}`;
}

/** Practice: new, learning, relearning, soonest due, cap 8. Review: review state, lowest retrievability, cap 20. */
export function selectDueTargets<T extends DueTarget>(
  targets: readonly T[],
  kind: SessionKind,
  now: number,
): T[] {
  const due: T[] = [];
  for (const target of targets) {
    if (target.due > now) {
      continue;
    }
    if (kind === 'practice') {
      if (target.state === State.New || target.state === State.Learning || target.state === State.Relearning) {
        due.push(target);
      }
    } else if (target.state === State.Review) {
      due.push(target);
    }
  }
  if (kind === 'practice') {
    due.sort((left, right) => left.due - right.due);
    return due.slice(0, PRACTICE_CAP);
  }
  due.sort((left, right) => {
    const retrieval = retrievabilityOf(toCard(memoryFromDue(left)), now) - retrievabilityOf(toCard(memoryFromDue(right)), now);
    if (retrieval !== 0) {
      return retrieval;
    }
    return left.due - right.due;
  });
  return due.slice(0, REVIEW_CAP);
}

export type WholeTarget = {
  promptField: string;
  answerField: string;
};

/** Whole-field facts a deck should keep active. Spans are stored separately and are not invented here. */
export function desiredWholeTargets(input: {
  promptField: string;
  answerField: string;
  bothSides: boolean;
  tested: readonly string[];
}): WholeTarget[] {
  if (!input.promptField || !input.answerField || input.promptField === input.answerField) {
    return [];
  }
  const tested = new Set(input.tested);
  if (!tested.has(input.promptField) || !tested.has(input.answerField)) {
    return [];
  }
  const targets: WholeTarget[] = [{ promptField: input.promptField, answerField: input.answerField }];
  if (input.bothSides) {
    targets.push({ promptField: input.answerField, answerField: input.promptField });
  }
  for (const field of input.tested) {
    if (field === input.promptField || field === input.answerField) {
      continue;
    }
    targets.push({ promptField: input.promptField, answerField: field });
  }
  return targets;
}

export function spanStillPresent(fieldValue: string, span: string): boolean {
  return span.length > 0 && fieldValue.includes(span);
}

function memoryFromDue(target: DueTarget): MemoryState {
  return {
    due: target.due,
    stability: target.stability,
    difficulty: 0,
    scheduledDays: 0,
    learningSteps: 0,
    reps: 0,
    lapses: 0,
    state: target.state,
    lastReview: target.lastReview,
  };
}

function retrievabilityOf(card: Card, now: number): number {
  if (card.state === State.New) {
    return 0;
  }
  const value = scheduler.retrievability(card, now);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return value;
}

function fromCard(card: Card): MemoryState {
  return {
    due: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: card.last_review ? card.last_review.getTime() : null,
  };
}

function toCard(memory: MemoryState): Card {
  return {
    due: new Date(memory.due),
    stability: memory.stability,
    difficulty: memory.difficulty,
    scheduled_days: memory.scheduledDays,
    learning_steps: memory.learningSteps,
    reps: memory.reps,
    lapses: memory.lapses,
    state: memory.state as State,
    last_review: memory.lastReview == null ? undefined : new Date(memory.lastReview),
  };
}
