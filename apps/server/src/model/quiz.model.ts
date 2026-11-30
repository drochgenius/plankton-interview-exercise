import type {
  ChoiceQuestion,
  PublicQuestion,
  PublicQuiz,
  Question,
  Quiz,
  QuizSummary,
} from 'shared-types';

/** Items saved before typed-answer questions existed have no `type`: they are multiple choice. */
function withType(question: Question): Question {
  if (question.type) return question;
  return { ...(question as Omit<ChoiceQuestion, 'type'>), type: 'choice' };
}

function toPublicQuestion(question: Question): PublicQuestion {
  if (question.type === 'text') {
    return { type: 'text', id: question.id, text: question.text };
  }
  return {
    type: 'choice',
    id: question.id,
    text: question.text,
    choices: question.choices.map((c) => ({ id: c.id, text: c.text })),
  };
}

export class QuizModel implements Quiz {
  id: string;
  title: string;
  description: string;
  questions: Question[];

  constructor(data: Quiz) {
    this.id = data.id;
    this.title = data.title;
    this.description = data.description;
    this.questions = data.questions.map(withType);
  }

  toSummary(): QuizSummary {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      questionCount: this.questions.length,
    };
  }

  /** The quiz without the correct answers. */
  toPublic(): PublicQuiz {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      questions: this.questions.map(toPublicQuestion),
    };
  }
}
