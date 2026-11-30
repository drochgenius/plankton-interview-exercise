import type { PublicQuestion, Submission } from 'shared-types';
import { sessionReducer, type QuizSessionState } from './quizSession.reducer';

const questions: PublicQuestion[] = [
  { type: 'choice', id: 'q1', text: 'One?', choices: [{ id: 'a', text: 'A' }] },
  { type: 'choice', id: 'q2', text: 'Two?', choices: [{ id: 'a', text: 'A' }] },
];

const textQuestions: PublicQuestion[] = [
  { type: 'text', id: 't1', text: 'One?' },
  { type: 'text', id: 't2', text: 'Two?' },
];

const startedText = (): QuizSessionState =>
  sessionReducer(null, {
    type: 'start',
    quizId: 'quiz',
    participantName: 'Sam',
    questions: textQuestions,
  })!;

const started = (): QuizSessionState =>
  sessionReducer(null, { type: 'start', quizId: 'quiz', participantName: 'Sam', questions })!;

describe('sessionReducer', () => {
  it('start creates a fresh session at the first question', () => {
    expect(started()).toEqual({
      quizId: 'quiz',
      participantName: 'Sam',
      questions,
      currentIndex: 0,
      answers: {},
      submission: null,
    });
  });

  it('start replaces an earlier session', () => {
    const old = sessionReducer(started(), { type: 'selectAnswer', choiceId: 'a' });
    const fresh = sessionReducer(old, {
      type: 'start',
      quizId: 'quiz',
      participantName: 'Alex',
      questions,
    });
    expect(fresh?.answers).toEqual({});
    expect(fresh?.participantName).toBe('Alex');
  });

  it('selectAnswer records the choice for the current question and can change it', () => {
    let state: ReturnType<typeof sessionReducer> = started();
    state = sessionReducer(state, { type: 'selectAnswer', choiceId: 'a' });
    expect(state?.answers).toEqual({ q1: 'a' });
    state = sessionReducer(state, { type: 'selectAnswer', choiceId: 'b' });
    expect(state?.answers).toEqual({ q1: 'b' });
  });

  it('next moves on and stops at the last question', () => {
    let state: ReturnType<typeof sessionReducer> = started();
    state = sessionReducer(state, { type: 'next' });
    expect(state?.currentIndex).toBe(1);
    state = sessionReducer(state, { type: 'next' });
    expect(state?.currentIndex).toBe(1);
  });

  it('finish stores the submission', () => {
    const submission: Submission = {
      id: 's1',
      quizId: 'quiz',
      participantName: 'Sam',
      answers: [],
      score: 1,
      total: 2,
      submittedAt: '2026-01-01T00:00:00.000Z',
    };
    expect(sessionReducer(started(), { type: 'finish', submission })?.submission).toEqual(
      submission,
    );
  });

  it('ignores actions when there is no session', () => {
    expect(sessionReducer(null, { type: 'next' })).toBeNull();
    expect(sessionReducer(null, { type: 'selectAnswer', choiceId: 'a' })).toBeNull();
    expect(sessionReducer(null, { type: 'submitTextAnswer', text: '4' })).toBeNull();
  });

  describe('submitTextAnswer', () => {
    it('records the trimmed answer and moves to the next question', () => {
      const state = sessionReducer(startedText(), { type: 'submitTextAnswer', text: '  4 ' });
      expect(state?.answers).toEqual({ t1: '4' });
      expect(state?.currentIndex).toBe(1);
    });

    it('records the last answer and stays on the last question', () => {
      let state: ReturnType<typeof sessionReducer> = startedText();
      state = sessionReducer(state, { type: 'submitTextAnswer', text: '4' });
      state = sessionReducer(state, { type: 'submitTextAnswer', text: '.5' });
      expect(state?.answers).toEqual({ t1: '4', t2: '.5' });
      expect(state?.currentIndex).toBe(1);
    });

    it('does not let a submitted answer be changed', () => {
      let state: ReturnType<typeof sessionReducer> = startedText();
      state = sessionReducer(state, { type: 'next' });
      state = sessionReducer(state, { type: 'submitTextAnswer', text: '0.5' });
      const again = sessionReducer(state, { type: 'submitTextAnswer', text: '7' });
      expect(again).toBe(state);
      expect(again?.answers).toEqual({ t2: '0.5' });
    });

    it('ignores an empty or whitespace-only answer', () => {
      const state = startedText();
      expect(sessionReducer(state, { type: 'submitTextAnswer', text: '   ' })).toBe(state);
    });

    it('is ignored on a multiple-choice question, and selectAnswer is ignored on a text question', () => {
      const choice = started();
      expect(sessionReducer(choice, { type: 'submitTextAnswer', text: '4' })).toBe(choice);
      const text = startedText();
      expect(sessionReducer(text, { type: 'selectAnswer', choiceId: 'a' })).toBe(text);
    });
  });
});
