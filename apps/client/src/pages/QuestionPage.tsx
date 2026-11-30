import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { Answer } from 'shared-types';
import { ApiError, submitAnswers } from '../api';
import { Button } from '../components/Button';
import { ChoiceCard } from '../components/ChoiceCard';
import choiceStyles from '../components/ChoiceCard.module.scss';
import { Actions, Card, ErrorBox, Layout } from '../components/Layout';
import { MathText } from '../components/MathText';
import { QuizProgress } from '../components/QuizProgress';
import { TextAnswerForm } from '../components/TextAnswerForm';
import { useQuizSession } from '../session/QuizSessionContext';

export function QuestionPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { session, dispatch } = useQuizSession();
  const [submitting, setSubmitting] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  if (!session || session.quizId !== id) {
    return <Navigate to={`/quizzes/${id}`} replace />;
  }
  // Already finished (for example the player pressed the browser Back button).
  if (session.submission) {
    return <Navigate to={`/quizzes/${id}/result`} replace />;
  }

  const total = session.questions.length;
  const index = session.currentIndex;
  const question = session.questions[index];
  if (!question) return <Navigate to={`/quizzes/${id}`} replace />;

  const selected = session.answers[question.id];
  const isLast = index === total - 1;

  /** `answersById` is passed in because a typed answer is not in `session` until the next render. */
  async function finish(answersById: Record<string, string>) {
    if (!session) return;
    setSubmitting(true);
    setErrorDetail(null);
    try {
      const answers = session.questions.flatMap((q): Answer[] => {
        const value = answersById[q.id];
        if (!value) return [];
        return [
          q.type === 'text'
            ? { questionId: q.id, text: value }
            : { questionId: q.id, choiceId: value },
        ];
      });
      const submission = await submitAnswers(id, session.participantName, answers);
      dispatch({ type: 'finish', submission });
      navigate(`/quizzes/${id}/result`);
    } catch (error) {
      setErrorDetail(error instanceof ApiError ? error.message : 'The server did not answer.');
      setSubmitting(false);
    }
  }

  const failed = errorDetail !== null;
  const errorBox = failed && (
    <ErrorBox
      message="Oops! We could not save your score. Please try again."
      detail={errorDetail}
    />
  );

  if (question.type === 'text') {
    const submitText = (text: string) => {
      // Already submitted: the only way here is "Try again" after a failed save.
      if (selected !== undefined) {
        void finish(session.answers);
        return;
      }
      dispatch({ type: 'submitTextAnswer', text });
      if (isLast) void finish({ ...session.answers, [question.id]: text.trim() });
    };

    return (
      <Layout>
        <QuizProgress total={total} completed={index} current={index} />
        <Card>
          <TextAnswerForm
            key={question.id}
            question={question}
            submittedAnswer={selected}
            busy={submitting}
            buttonLabel={failed ? 'Try again' : 'Submit'}
            onSubmit={submitText}
          >
            {errorBox}
          </TextAnswerForm>
        </Card>
      </Layout>
    );
  }

  const label = failed ? 'Try again' : isLast ? 'Finish' : 'Next';
  const onClick = isLast ? () => finish(session.answers) : () => dispatch({ type: 'next' });

  return (
    <Layout>
      <QuizProgress total={total} completed={index} current={index} />
      <Card>
        <fieldset className={choiceStyles.choices} key={question.id}>
          <legend className={choiceStyles.question}>
            <MathText text={question.text} />
          </legend>
          {question.choices.map((choice) => (
            <ChoiceCard
              key={choice.id}
              name={question.id}
              choice={choice}
              selected={selected === choice.id}
              onSelect={(choiceId) => dispatch({ type: 'selectAnswer', choiceId })}
            />
          ))}
        </fieldset>
        {errorBox}
        <Actions hint={selected ? undefined : 'Pick an answer to go on.'}>
          <Button disabled={!selected || submitting} onClick={onClick}>
            {label}
          </Button>
        </Actions>
      </Card>
    </Layout>
  );
}
