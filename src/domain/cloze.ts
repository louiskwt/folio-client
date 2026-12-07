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