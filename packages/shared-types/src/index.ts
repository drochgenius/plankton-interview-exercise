export interface Choice {
  id: string;
  text: string;
}

/** A multiple-choice question: the learner picks one of the choices. */
export interface ChoiceQuestion {
  type: 'choice';
  id: string;
  text: string;
  choices: Choice[];
  correctChoiceId: string;
}

/** A typed-answer question: the learner types the answer into a text field. */
export interface TextQuestion {
  type: 'text';
  id: string;
  text: string;
  /**
   * The answers marked correct. Whitespace and letter case are ignored, and numbers are
   * compared by value, so "0.5" also accepts ".5" and "0.50". Other formats, such as "1/2",
   * are only accepted when listed here.
   */
  acceptedAnswers: string[];
}

export type Question = ChoiceQuestion | TextQuestion;

export interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: Question[];
}

export interface ChoiceAnswer {
  questionId: string;
  choiceId: string;
}

export interface TextAnswer {
  questionId: string;
  text: string;
}

export type Answer = ChoiceAnswer | TextAnswer;

export interface Submission {
  id: string;
  quizId: string;
  participantName: string;
  answers: Answer[];
  score: number;
  total: number;
  /** ISO 8601 timestamp. */
  submittedAt: string;
}

export interface QuizSummary {
  id: string;
  title: string;
  description: string;
  questionCount: number;
}

export type PublicChoiceQuestion = Omit<ChoiceQuestion, 'correctChoiceId'>;
export type PublicTextQuestion = Omit<TextQuestion, 'acceptedAnswers'>;

/** A question as sent to the client: the correct answer is left out. */
export type PublicQuestion = PublicChoiceQuestion | PublicTextQuestion;

/** A quiz as sent to the client. */
export type PublicQuiz = Omit<Quiz, 'questions'> & { questions: PublicQuestion[] };
