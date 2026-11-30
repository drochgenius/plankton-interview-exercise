import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { PublicTextQuestion } from 'shared-types';
import pageStyles from '../pages/Pages.module.scss';
import { Button } from './Button';
import choiceStyles from './ChoiceCard.module.scss';
import { Actions } from './Layout';
import { MathText } from './MathText';

export const MAX_TEXT_ANSWER_LENGTH = 50;

interface TextAnswerFormProps {
  question: PublicTextQuestion;
  /** The answer already submitted for this question. When set, the field is read-only. */
  submittedAnswer?: string;
  busy: boolean;
  buttonLabel: string;
  /** Shown between the field and the button, for example an error box. */
  children?: ReactNode;
  onSubmit: (text: string) => void;
}

/**
 * A typed answer. Nothing is recorded while typing: the answer is only sent when the learner
 * presses the button or Enter. Render it with `key={question.id}` so each question starts empty.
 */
export function TextAnswerForm({
  question,
  submittedAnswer,
  busy,
  buttonLabel,
  children,
  onSubmit,
}: TextAnswerFormProps) {
  const [draft, setDraft] = useState(submittedAnswer ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const questionId = `${id}-question`;
  const hintId = `${id}-hint`;

  const locked = submittedAnswer !== undefined;
  const empty = draft.trim() === '';
  const hint = !locked && empty ? 'Type an answer to go on.' : undefined;

  // Each question mounts a new form, so keyboard users land straight in the answer field.
  useEffect(() => inputRef.current?.focus(), []);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || (!locked && empty)) return;
    onSubmit(locked ? submittedAnswer : draft);
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset className={choiceStyles.choices}>
        <legend id={questionId} className={choiceStyles.question}>
          <MathText text={question.text} />
        </legend>
        <input
          ref={inputRef}
          className={pageStyles.nameInput}
          type="text"
          inputMode="text"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={MAX_TEXT_ANSWER_LENGTH}
          aria-labelledby={questionId}
          aria-describedby={hint ? hintId : undefined}
          readOnly={locked}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      </fieldset>
      {children}
      <Actions hint={hint} hintId={hintId}>
        <Button type="submit" disabled={busy || (!locked && empty)}>
          {buttonLabel}
        </Button>
      </Actions>
    </form>
  );
}
