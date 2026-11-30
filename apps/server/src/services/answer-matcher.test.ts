import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isTextAnswerCorrect, normalizeAnswer } from './answer-matcher.ts';

describe('normalizeAnswer', () => {
  it('removes all whitespace and ignores letter case', () => {
    assert.equal(normalizeAnswer('  One Half \t'), 'onehalf');
    assert.equal(normalizeAnswer(' 1 / 2 '), '1/2');
  });
});

describe('isTextAnswerCorrect', () => {
  const accepts: [string, string, string[]][] = [
    ['an exact match', '61', ['61']],
    ['surrounding whitespace', '  61 \n', ['61']],
    ['a leading-dot decimal', '.5', ['0.5']],
    ['a leading-zero decimal when .5 is listed', '0.5', ['.5']],
    ['trailing zeros', '0.50', ['0.5']],
    ['a whole number written as a decimal', '9.0', ['9']],
    ['an explicit plus sign', '+9', ['9']],
    ['a negative number', ' -3 ', ['-3']],
    ['a listed fraction', '1/2', ['0.5', '1/2']],
    ['a listed fraction with spaces', '1 / 2', ['1/2']],
    ['a listed word in another case', 'Half', ['half']],
  ];
  for (const [name, input, accepted] of accepts) {
    it(`accepts ${name}`, () => {
      assert.equal(isTextAnswerCorrect(input, accepted), true);
    });
  }

  const rejects: [string, string, string[]][] = [
    ['a wrong number', '62', ['61']],
    ['a fraction that is not listed', '1/2', ['0.5']],
    ['a different sign', '3', ['-3']],
    ['an empty answer', '', ['61']],
    ['a whitespace-only answer', '   ', ['61']],
    ['a number with extra text', '61 apples', ['61']],
    ['a lone dot', '.', ['0']],
    ['any answer when nothing is accepted', '61', []],
  ];
  for (const [name, input, accepted] of rejects) {
    it(`rejects ${name}`, () => {
      assert.equal(isTextAnswerCorrect(input, accepted), false);
    });
  }
});
