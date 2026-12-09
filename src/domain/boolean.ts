// A true/false ask is another way to grade the same recall target, not a second schedule.

export type BooleanChallenge = {
  statement: string;
  expected: boolean;
};

function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** About one target in four is asked as true/false, stable for a given id. */
export function asksBoolean(targetId: string): boolean {
  return hashString(targetId) % 4 === 0;
}

export function booleanChallenge(input: {
  targetId: string;
  prompt: string;
  answer: string;
  pool: readonly string[];
}): BooleanChallenge | null {
  if (!asksBoolean(input.targetId)) {
    return null;
  }
  const answer = input.answer.trim();
  const prompt = input.prompt.trim();
  if (!answer || !prompt) {
    return null;
  }
  const wantFalse = hashString(`${input.targetId}:face`) % 2 === 0;
  if (!wantFalse) {
    return { statement: `${prompt} — ${answer}`, expected: true };
  }
  const key = answer.toLowerCase();
  let distractor = '';
  for (const raw of input.pool) {
    const text = raw.trim();
    if (!text || text.toLowerCase() === key) {
      continue;
    }
    distractor = text;
    break;
  }
  if (!distractor) {
    return { statement: `${prompt} — ${answer}`, expected: true };
  }
  return { statement: `${prompt} — ${distractor}`, expected: false };
}
