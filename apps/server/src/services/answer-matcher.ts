/** A plain decimal number such as "7", "-3", "0.5", ".5" or "5.". */
const DECIMAL = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

/** Removes every whitespace character and ignores letter case, so " 1 / 2 " equals "1/2". */
export function normalizeAnswer(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase();
}

function toNumber(normalized: string): number | undefined {
  return DECIMAL.test(normalized) ? Number(normalized) : undefined;
}

/**
 * True when the typed answer matches one of the accepted answers.
 * Numbers are compared by value ("0.5", ".5" and "0.50" are equal). Anything else, such as a
 * fraction or a word, must match an accepted answer after normalization.
 */
export function isTextAnswerCorrect(input: string, acceptedAnswers: readonly string[]): boolean {
  const given = normalizeAnswer(input);
  if (given === '') return false;
  const givenNumber = toNumber(given);

  return acceptedAnswers.some((accepted) => {
    const expected = normalizeAnswer(accepted);
    if (expected === given) return true;
    const expectedNumber = toNumber(expected);
    return (
      givenNumber !== undefined && expectedNumber !== undefined && givenNumber === expectedNumber
    );
  });
}
