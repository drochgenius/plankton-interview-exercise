import type { PublicQuestion, Submission } from 'shared-types';

export interface QuizSessionState {
  quizId: string;
  participantName: string;
  /** Already shuffled. */
  questions: PublicQuestion[];
  currentIndex: number;
  /** For each question id: the chosen choice id, or the submitted text for a typed answer. */
  answers: Record<string, string>;
  submission: Submission | null;
}

/** `null` means there is no session yet. */
export type SessionState = QuizSessionState | null;

export type SessionAction =
  | { type: 'start'; quizId: string; participantName: string; questions: PublicQuestion[] }
  | { type: 'selectAnswer'; choiceId: string }
  /** Records a typed answer for the current question and moves on. It cannot be changed later. */
  | { type: 'submitTextAnswer'; text: string }
  | { type: 'next' }
  | { type: 'finish'; submission: Submission };

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  switch (action.type) {
    case 'start':
      return {
        quizId: action.quizId,
        participantName: action.participantName,
        questions: action.questions,
        currentIndex: 0,
        answers: {},
        submission: null,
      };
    case 'selectAnswer': {
      const question = state?.questions[state.currentIndex];
      if (!state || !question || question.type !== 'choice') return state;
      return { ...state, answers: { ...state.answers, [question.id]: action.choiceId } };
    }
    case 'submitTextAnswer': {
      const question = state?.questions[state.currentIndex];
      const text = action.text.trim();
      if (!state || !question || question.type !== 'text' || text === '') return state;
      if (question.id in state.answers) return state; // already submitted: no edits
      const isLast = state.currentIndex >= state.questions.length - 1;
      return {
        ...state,
        answers: { ...state.answers, [question.id]: text },
        currentIndex: isLast ? state.currentIndex : state.currentIndex + 1,
      };
    }
    case 'next':
      if (!state || state.currentIndex >= state.questions.length - 1) return state;
      return { ...state, currentIndex: state.currentIndex + 1 };
    case 'finish':
      return state ? { ...state, submission: action.submission } : state;
  }
}
