import type { Choice, ChoiceQuestion, Quiz, TextQuestion } from 'shared-types';

/** Builds a question whose choices are a, b, c, d in the order given. */
function question(
  id: string,
  text: string,
  choices: [string, string, string, string],
  correct: 'a' | 'b' | 'c' | 'd',
): ChoiceQuestion {
  const ids = ['a', 'b', 'c', 'd'];
  return {
    type: 'choice',
    id,
    text,
    choices: choices.map((choiceText, index): Choice => ({ id: ids[index]!, text: choiceText })),
    correctChoiceId: correct,
  };
}

/**
 * Builds a question the learner answers by typing. Numbers are compared by value, so "0.5"
 * also accepts ".5". List every other accepted format (fractions, words) explicitly.
 */
function textQuestion(id: string, text: string, acceptedAnswers: string[]): TextQuestion {
  return { type: 'text', id, text, acceptedAnswers };
}

export const quizzes: Quiz[] = [
  {
    id: 'math-practice',
    title: 'Math Practice',
    description: 'Add, subtract, multiply and compare fractions.',
    questions: [
      textQuestion('q1', 'What is $34 + 27$?', ['61']),
      textQuestion('q2', 'What is $83 - 46$?', ['37']),
      textQuestion('q3', 'What is $7 \\times 8$?', ['56']),
      textQuestion('q4', 'What is half of $18$?', ['9']),
      textQuestion(
        'q5',
        'Which is larger, $\\frac{1}{2}$ or $\\frac{1}{4}$? Type the fraction, for example 2/3.',
        ['1/2', '\\frac{1}{2}', '½', '0.5', 'half', 'one half'],
      ),
    ],
  },
  {
    id: 'english-practice',
    title: 'English Practice',
    description: 'Spelling, plurals, opposites and sentences.',
    questions: [
      question(
        'q1',
        'Which word is spelled correctly?',
        ['freind', 'frend', 'friend', 'frind'],
        'c',
      ),
      question(
        'q2',
        'What is the plural of "child"?',
        ['childs', 'children', 'childen', 'childrens'],
        'b',
      ),
      question('q3', 'What is the opposite of "hot"?', ['cold', 'soft', 'big', 'dry'], 'a'),
      question(
        'q4',
        'Which word is a verb in this sentence: "The dog runs fast."?',
        ['dog', 'The', 'runs', 'fast'],
        'c',
      ),
      question(
        'q5',
        'Which mark goes at the end of this sentence: "How old are you"?',
        ['.', ',', '!', '?'],
        'd',
      ),
    ],
  },
];
