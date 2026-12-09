import { describe, expect, it } from 'vitest';

import { activityGrid, masteryCounts } from './activity';
import { asksBoolean, booleanChallenge } from './boolean';
import { addField, cardValuesError, wordCount } from './fields';
import {
  desiredWholeTargets,
  explainMemory,
  gradeMemory,
  initialMemory,
  PRACTICE_CAP,
  ratingFor,
  REVIEW_CAP,
  selectDueTargets,
  type DueTarget,
} from './schedule';
import { COVER_INK, COVER_PAPER, titleColorFromRgba } from './tone';

const start = Date.UTC(2026, 0, 1);

function due(id: string, state: number, at: number, stability = 1): DueTarget {
  return { id, cardId: 'card', state, due: at, stability, lastReview: at - 86_400_000 };
}

describe('limits', () => {
  it('stops a deck at 6 fields', () => {
    const fields = ['A', 'B', 'C', 'D', 'E', 'F'];
    expect(addField(fields, 'G').ok).toBe(false);
  });

  it('stops a field at 40 words', () => {
    const words = Array.from({ length: 41 }, (_, index) => `w${index}`).join(' ');
    expect(wordCount(words)).toBe(41);
    expect(cardValuesError({ Body: words })).toMatch(/40 words/);
    expect(cardValuesError({ Body: 'one two' })).toBeNull();
  });
});

describe('schedule', () => {
  it('maps a clean miss to Again and an unaided hit to Good', () => {
    expect(ratingFor('wrong', false)).toBe('again');
    expect(ratingFor('right', true)).toBe('hard');
    expect(ratingFor('right', false)).toBe('good');
  });

  it('gives Good a later due date than Again on the same card', () => {
    const memory = initialMemory(false, start);
    const afterGood = gradeMemory(memory, 'good', start);
    expect(afterGood.due).toBeGreaterThan(start);
    const good = gradeMemory(afterGood, 'good', afterGood.due);
    const again = gradeMemory(afterGood, 'again', afterGood.due);
    expect(good.due).toBeGreaterThan(again.due);
    expect(good.state).toBe(2);
    const explained = explainMemory(afterGood, afterGood.due);
    expect(explained.goodDue).toBeGreaterThan(explained.againDue);
    expect(explained.state).toBe('Learning');
  });

  it('hides a future review card and caps each session', () => {
    const now = start + 10_000;
    const hidden = due('later', 2, now + 5 * 86_400_000, 20);
    const forgotten = due('soon', 2, now - 1000, 1);
    const fresh = due('new', 0, now - 1, 0);
    expect(selectDueTargets([hidden, forgotten, fresh], 'review', now).map((target) => target.id)).toEqual(['soon']);
    expect(selectDueTargets([hidden, forgotten, fresh], 'practice', now).map((target) => target.id)).toEqual(['new']);

    const many = Array.from({ length: 30 }, (_, index) => due(`p${index}`, 0, now - index));
    expect(selectDueTargets(many, 'practice', now)).toHaveLength(PRACTICE_CAP);
    const reviews = Array.from({ length: 30 }, (_, index) => due(`r${index}`, 2, now - index * 86_400_000, 1 + index));
    expect(selectDueTargets(reviews, 'review', now)).toHaveLength(REVIEW_CAP);
  });

  it('schedules both sides and a tested extra, and skips an untested extra', () => {
    expect(
      desiredWholeTargets({
        promptField: 'Heading',
        answerField: 'Body',
        bothSides: true,
        tested: ['Heading', 'Body', 'Cue'],
      }),
    ).toEqual([
      { promptField: 'Heading', answerField: 'Body' },
      { promptField: 'Body', answerField: 'Heading' },
      { promptField: 'Heading', answerField: 'Cue' },
    ]);
    expect(
      desiredWholeTargets({
        promptField: 'Heading',
        answerField: 'Body',
        bothSides: false,
        tested: ['Heading', 'Body', 'Cue'],
      }).map((target) => target.answerField),
    ).toEqual(['Body', 'Cue']);
  });
});

describe('boolean', () => {
  it('builds a false statement from another card and keeps the choice stable', () => {
    const pool = ['advocate', 'undermine', 'substantial'];
    let targetId = 't0';
    for (let index = 0; index < 40 && !asksBoolean(targetId); index += 1) {
      targetId = `t${index}`;
    }
    expect(asksBoolean(targetId)).toBe(true);
    const first = booleanChallenge({ targetId, prompt: 'publicly support', answer: 'advocate', pool });
    const second = booleanChallenge({ targetId, prompt: 'publicly support', answer: 'advocate', pool });
    expect(second).toEqual(first);
    expect(first?.statement.startsWith('publicly support — ')).toBe(true);
  });
});

describe('activity and tone', () => {
  it('puts today’s attempts on the last cell and counts due memory', () => {
    const cells = activityGrid([start], start);
    expect(cells).toHaveLength(84);
    expect(cells[cells.length - 1]?.count).toBe(1);
    expect(masteryCounts([{ state: 2, due: start - 1 }, { state: 0, due: start + 1 }], start)).toEqual({
      fresh: 1,
      learning: 0,
      review: 1,
      dueNow: 1,
    });
  });

  it('uses black type on a bright cover and white type on a dark one', () => {
    const bright = new Uint8Array(8 * 4).fill(240);
    const dark = new Uint8Array(8 * 4).fill(10);
    expect(titleColorFromRgba(bright, 2, 4)).toBe(COVER_INK);
    expect(titleColorFromRgba(dark, 2, 4)).toBe(COVER_PAPER);
  });

  it('ignores a dark bottom when the center is bright', () => {
    const width = 2;
    const height = 10;
    const data = new Uint8Array(width * height * 4);
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      const y = Math.floor(pixel / width);
      const value = y >= 7 ? 10 : 240;
      const index = pixel * 4;
      data[index] = value;
      data[index + 1] = value;
      data[index + 2] = value;
      data[index + 3] = 255;
    }
    expect(titleColorFromRgba(data, width, height)).toBe(COVER_INK);
  });

  it('borrows a dark purple when the center is white and the picture is purple', () => {
    const width = 8;
    const height = 8;
    const data = new Uint8Array(width * height * 4);
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      const inCenter = x >= 2 && x < 6 && y >= 3 && y < 6;
      const index = pixel * 4;
      data[index] = inCenter ? 255 : 124;
      data[index + 1] = inCenter ? 255 : 92;
      data[index + 2] = inCenter ? 255 : 255;
      data[index + 3] = 255;
    }
    const color = titleColorFromRgba(data, width, height);
    const red = Number.parseInt(color.slice(1, 3), 16);
    const green = Number.parseInt(color.slice(3, 5), 16);
    const blue = Number.parseInt(color.slice(5, 7), 16);
    expect(color).not.toBe(COVER_PAPER);
    expect(blue).toBeGreaterThan(green);
    expect(red + green + blue).toBeLessThan(420);
  });
});
