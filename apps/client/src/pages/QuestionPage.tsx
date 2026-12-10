import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { Answer } from 'shared-types';
import { ApiError, submitAnswers } from '../api';
import { Button } from '../components/Button';
import { ChoiceCard } from '../components/ChoiceCard';
import choiceStyles from '../components/ChoiceCard.module.scss';
import { Actions, Card, ErrorBox, Layout } from '../components/Layout';
import { MathText } from '../components/MathText';
import { QuizProgress } from '../components/QuizProgress';
import { useQuizSession } from '../session/QuizSessionContext';
import styles from './Pages.module.scss';

export function QuestionPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { session, dispatch } = useQuizSession();
  const [submitting, setSubmitting] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const answerInputRef = useRef<HTMLInputElement>(null);
  const currentQuestion = session?.questions[session.currentIndex];

  useEffect(() => {
    if (currentQuestion && !currentQuestion.choices) answerInputRef.current?.focus();
  }, [currentQuestion?.id, currentQuestion?.choices]);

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

  async function finish() {
    if (!session) return;
    setSubmitting(true);
    setErrorDetail(null);
    try {
      const answers: Answer[] = session.questions.flatMap((q): Answer[] => {
        const value = session.answers[q.id];
        if (!value?.trim()) return [];
        return q.choices
          ? [{ questionId: q.id, choiceId: value }]
          : [{ questionId: q.id, answer: value.trim() }];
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
  const hasAnswer = selected?.trim() !== '' && selected !== undefined;
  const label = failed
    ? 'Try again'
    : isLast
      ? 'Finish'
      : session.questionType === 'input'
        ? 'Submit'
        : 'Next';
  const onClick = isLast ? finish : () => dispatch({ type: 'next' });

  return (
    <Layout>
      <QuizProgress total={total} completed={index} current={index} />
      <Card>
        <fieldset className={choiceStyles.choices} key={question.id}>
          <legend className={choiceStyles.question}>
            <MathText text={question.text} />
          </legend>
          {question.choices?.map((choice) => (
            <ChoiceCard
              key={choice.id}
              name={question.id}
              choice={choice}
              selected={selected === choice.id}
              onSelect={(value) => dispatch({ type: 'selectAnswer', value })}
            />
          ))}
          {!question.choices && (
            <input
              id={`answer-${question.id}`}
              aria-label="Your answer"
              ref={answerInputRef}
              className={styles.nameInput}
              type="text"
              autoComplete="off"
              autoCapitalize="off"
              inputMode="text"
              placeholder="Type your answer"
              value={selected ?? ''}
              onChange={(event) => dispatch({ type: 'selectAnswer', value: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && hasAnswer && !submitting) {
                  event.preventDefault();
                  onClick();
                }
              }}
            />
          )}
        </fieldset>
        {failed && (
          <ErrorBox
            message="Oops! We could not save your score. Please try again."
            detail={errorDetail}
          />
        )}
        <Actions hint={hasAnswer ? undefined : 'Pick an answer to go on.'}>
          <Button disabled={!hasAnswer || submitting} onClick={onClick}>
            {label}
          </Button>
        </Actions>
      </Card>
    </Layout>
  );
}
