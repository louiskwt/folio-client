// Summary cloze gaps one word inside the prompt sentence.
// If the back-of-card answer appears in that sentence, that word is the gap.
// Otherwise the gap is a middle content word ("publicly support a proposal" → support).

const STOP = new Set([
  'a',
  'an',
  'the',
  'of',
  'for',
  'to',
  'in',
  'on',
  'at',
  'by',
  'with',
  'from',
  'and',
  'or',
  'as',
  'into',
  'over',
  'something',
  'that',
  'this',
]);

export type SummaryCloze = {
  before: string;
  after: string;
  word: string;
};

export function summaryCloze(sentence: string, backAnswer: string): SummaryCloze | null {
  const trimmed = sentence.trim();
  const parts = [...trimmed.matchAll(/\S+/g)];
  if (parts.length < 2) {
    return null;
  }
  const answerKeys = new Set(
    backAnswer
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((token) => coreOf(token).toLowerCase()),
  );
  let index = -1;
  if (answerKeys.size > 0) {
    index = parts.findIndex((part) => answerKeys.has(coreOf(part[0]).toLowerCase()));
  }
  if (index < 0) {
    const middle: number[] = [];
    for (let cursor = 1; cursor < parts.length - 1; cursor += 1) {
      const bare = coreOf(parts[cursor][0]);
      if (bare.length >= 4 && !STOP.has(bare.toLowerCase())) {
        middle.push(cursor);
      }
    }
    if (middle.length > 0) {
      middle.sort((left, right) => coreOf(parts[right][0]).length - coreOf(parts[left][0]).length || left - right);
      index = middle[0] ?? -1;
    }
  }
  if (index < 0) {
    let bestLength = 0;
    for (let cursor = 0; cursor < parts.length; cursor += 1) {
      const bare = coreOf(parts[cursor][0]);
      if (bare.length < 4 || STOP.has(bare.toLowerCase())) {
        continue;
      }
      if (bare.length >= bestLength) {
        bestLength = bare.length;
        index = cursor;
      }
    }
  }
  const part = index >= 0 ? parts[index] : undefined;
  if (!part || part.index == null) {
    return null;
  }
  const raw = part[0];
  const bare = coreOf(raw);
  if (!bare) {
    return null;
  }
  const lead = raw.indexOf(bare);
  const start = part.index + lead;
  const end = start + bare.length;
  return {
    before: trimmed.slice(0, start),
    after: trimmed.slice(end),
    word: bare,
  };
}

function coreOf(token: string): string {
  return token.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
}

// Example sentences with ___ mark where the answer goes (HKDSE seed convention).

export type ClozeSpan = {
  before: string;
  after: string;
};

const BLANK = /___+/;

export function clozeFromExample(example: string): ClozeSpan | null {
  const match = example.match(BLANK);
  if (!match || match.index == null) {
    return null;
  }
  const start = match.index;
  const end = start + match[0].length;
  return {
    before: example.slice(0, start),
    after: example.slice(end),
  };
}

/** First non-answer field whose text contains a cloze blank. */
export function findClozeExample(
  values: Record<string, string>,
  fields: readonly string[],
  answerField: string,
): string | null {
  for (const field of fields) {
    if (field === answerField) {
      continue;
    }
    const text = (values[field] ?? '').trim();
    if (text && clozeFromExample(text)) {
      return text;
    }
  }
  return null;
}