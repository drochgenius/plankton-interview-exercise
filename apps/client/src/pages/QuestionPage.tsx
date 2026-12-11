import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import type { AcceptedFormat, Answer } from 'shared-types';
import { ApiError, submitAnswers } from '../api';
import { Button } from '../components/Button';
import { ChoiceCard } from '../components/ChoiceCard';
import choiceStyles from '../components/ChoiceCard.module.scss';
import { Actions, Card, ErrorBox, Layout } from '../components/Layout';
import { MathText } from '../components/MathText';
import { QuizProgress } from '../components/QuizProgress';
import { useQuizSession } from '../session/QuizSessionContext';
import styles from './Pages.module.scss';

function matchesFormat(value: string, format: AcceptedFormat): boolean {
  const input = value.trim();
  switch (format) {
    case 'text':
      return input.length > 0;
    case 'integer':
      return /^[+-]?\d+$/.test(input);
    case 'decimal':
      return /^[+-]?(?:\d+\.\d*|\.\d+)$/.test(input);
    case 'fraction':
      return /^[+-]?\d+\/[+-]?\d+$/.test(input) && Number(input.split('/')[1]) !== 0;
  }
}

function filterInput(value: string, formats: AcceptedFormat[]): string {
  if (formats.length === 0 || formats.includes('text')) return value;
  const allowed = `0-9+\\-${formats.includes('decimal') ? '.' : ''}${formats.includes('fraction') ? '/' : ''}`;
  return value.replace(new RegExp(`[^${allowed}]`, 'g'), '');
}

function formatExamples(formats: AcceptedFormat[]): string {
  const examples: Record<AcceptedFormat, string> = {
    text: '2a',
    integer: '12',
    decimal: '0.75 or .75',
    fraction: '1/2',
  };
  return formats.map((format) => `${format} (for example, ${examples[format]})`).join(' or ');
}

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
  const acceptedFormats = question.acceptedFormats ?? [];
  const inputType = acceptedFormats.includes('fraction') || acceptedFormats.includes('text') ? 'text' : 'number';
  const integerOnly = acceptedFormats.length > 0 && acceptedFormats.every((format) => format === 'integer');
  const hasValue = selected !== undefined && selected.trim() !== '';
  const validFormat =
    acceptedFormats.length === 0 ||
    (hasValue && acceptedFormats.some((format) => matchesFormat(selected, format)));
  const hasAnswer = hasValue && validFormat;
  const inputHint = hasValue && !validFormat
    ? `Use ${formatExamples(acceptedFormats)}.`
    : undefined;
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
              aria-describedby={`answer-hint-${question.id}`}
              aria-invalid={hasValue && !validFormat}
              ref={answerInputRef}
              className={styles.nameInput}
              type={inputType}
              step={inputType === 'number' ? (integerOnly ? 1 : 'any') : undefined}
              autoComplete="off"
              autoCapitalize="off"
              inputMode={inputType === 'text' ? 'text' : 'decimal'}
              placeholder="Type your answer"
              value={selected ?? ''}
              onChange={(event) =>
                dispatch({
                  type: 'selectAnswer',
                  value: filterInput(event.target.value, acceptedFormats),
                })
              }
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
        <Actions
          hint={question.choices ? (hasAnswer ? undefined : 'Pick an answer to go on.') : inputHint}
          hintId={!question.choices ? `answer-hint-${question.id}` : undefined}
          hintRole={!question.choices ? 'status' : undefined}
        >
          <Button disabled={!hasAnswer || submitting} onClick={onClick}>
            {label}
          </Button>
        </Actions>
      </Card>
    </Layout>
  );
}
