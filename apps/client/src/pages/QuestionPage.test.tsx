import { screen, within } from '@testing-library/react';
import type { PublicQuiz } from 'shared-types';
import { json, mockFetch, quiz, renderApp } from '../test-utils';

afterEach(() => vi.unstubAllGlobals());

const quizRoute = { 'GET /api/quizzes/math-practice': () => json(quiz) };
const inputQuiz: PublicQuiz = {
  ...quiz,
  questionType: 'input',
  questions: [
    { id: 'q1', text: 'What is 2 plus 2?', acceptedFormats: ['integer'] },
    { id: 'q2', text: 'What is 3 plus 3?', acceptedFormats: ['integer'] },
  ],
};

async function startQuiz(routes: Record<string, () => Response | Promise<Response>> = {}) {
  const fetchMock = mockFetch({ ...quizRoute, ...routes });
  const user = renderApp('/quizzes/math-practice');
  await user.type(await screen.findByLabelText('Your name'), 'Sam');
  await user.click(screen.getByRole('button', { name: 'Start quiz' }));
  await screen.findByText(/Question 1 of 2/);
  return { user, fetchMock };
}

describe('QuestionPage', () => {
  it('redirects to the intro page when there is no session', async () => {
    mockFetch(quizRoute);
    renderApp('/quizzes/math-practice/play');
    expect(await screen.findByLabelText('Your name')).toBeInTheDocument();
  });

  it('shows the progress and keeps Next disabled, with a hint, until a choice is selected', async () => {
    const { user } = await startQuiz();

    expect(screen.getByText('Question 1 of 2 · 0 done · 1 left')).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next).toBeDisabled();
    expect(screen.getByText('Pick an answer to go on.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /back/i })).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('radio')[0]!);
    expect(next).toBeEnabled();
    expect(screen.queryByText('Pick an answer to go on.')).not.toBeInTheDocument();
  });

  it('lets the player change the choice before clicking Next', async () => {
    const { user } = await startQuiz();
    const [first, second] = screen.getAllByRole('radio');
    await user.click(first!);
    await user.click(second!);
    expect(first).not.toBeChecked();
    expect(second).toBeChecked();
  });

  it('advances on Enter and focuses the next input question', async () => {
    mockFetch({
      'GET /api/quizzes/math-practice': () => json(inputQuiz),
    });
    const user = renderApp('/quizzes/math-practice');
    await user.type(await screen.findByLabelText('Your name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));

    const firstInput = await screen.findByLabelText('Your answer');
    expect(firstInput).toHaveFocus();
    await user.type(firstInput, '4{Enter}');

    expect(await screen.findByText(/Question 2 of 2/)).toBeInTheDocument();
    expect(screen.getByLabelText('Your answer')).toHaveFocus();
  });

  it('trims input answers before submitting and does not allow whitespace-only answers', async () => {
    const submission = {
      id: 's1',
      quizId: 'math-practice',
      participantName: 'Sam',
      answers: [],
      score: 2,
      total: 2,
      submittedAt: '2026-01-01T00:00:00.000Z',
    };
    const fetchMock = mockFetch({
      'GET /api/quizzes/math-practice': () => json(inputQuiz),
      'POST /api/quizzes/math-practice/submissions': () => json(submission, 201),
    });
    const user = renderApp('/quizzes/math-practice');
    await user.type(await screen.findByLabelText('Your name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));

    const firstInput = await screen.findByLabelText('Your answer');
    await user.type(firstInput, '   ');
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    await user.clear(firstInput);
    await user.type(firstInput, ' 4 ');
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    const secondInput = await screen.findByLabelText('Your answer');
    await user.type(secondInput, ' 6 ');
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(post[1]!.body as string);
    expect(body.answers.map((answer: { answer: string }) => answer.answer).sort()).toEqual([
      '4',
      '6',
    ]);
  });

  it('filters non-numeric characters when integer format is expected', async () => {
    mockFetch({
      'GET /api/quizzes/math-practice': () => json(inputQuiz),
    });
    const user = renderApp('/quizzes/math-practice');
    await user.type(await screen.findByLabelText('Your name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));

    const input = await screen.findByLabelText('Your answer');
    await user.type(input, 'not a number');

    expect((input as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('accepts decimal notation and filters non-numeric characters', async () => {
    const decimalQuiz: PublicQuiz = {
      ...inputQuiz,
      questions: [{ id: 'q1', text: 'Enter a decimal.', acceptedFormats: ['decimal'] }],
    };
    mockFetch({
      'GET /api/quizzes/math-practice': () => json(decimalQuiz),
    });
    const user = renderApp('/quizzes/math-practice');
    await user.type(await screen.findByLabelText('Your name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));
    const input = await screen.findByLabelText('Your answer');
    await user.type(input, '.5abc');

    expect(Number((input as HTMLInputElement).value)).toBe(0.5);
    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled();
  });

  it('accepts alphanumeric answers when text format is allowed', async () => {
    const textQuiz: PublicQuiz = {
      ...inputQuiz,
      questions: [{ id: 'q1', text: 'Enter an algebraic answer.', acceptedFormats: ['text'] }],
    };
    mockFetch({ 'GET /api/quizzes/math-practice': () => json(textQuiz) });
    const user = renderApp('/quizzes/math-practice');
    await user.type(await screen.findByLabelText('Your name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));
    const input = await screen.findByLabelText('Your answer');
    expect(input).toHaveAttribute('type', 'text');
    await user.type(input, '2a');

    expect(input).toHaveValue('2a');
    expect(screen.getByRole('button', { name: 'Finish' })).toBeEnabled();
  });

  it('shows Finish on the last question and Next before it', async () => {
    const { user } = await startQuiz();
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByText(/Question 2 of 2/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Finish' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });

  it('submits every answer on Finish and shows the result', async () => {
    const { user, fetchMock } = await startQuiz({
      'POST /api/quizzes/math-practice/submissions': () =>
        json(
          {
            id: 's1',
            quizId: 'math-practice',
            participantName: 'Sam',
            answers: [],
            score: 1,
            total: 2,
            submittedAt: '2026-01-01T00:00:00.000Z',
          },
          201,
        ),
    });
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getAllByRole('radio')[1]!);
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByText('You got 1 out of 2')).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(post[1]!.body as string);
    expect(body.participantName).toBe('Sam');
    expect(body.answers).toHaveLength(2);
    expect(body.answers.map((a: { questionId: string }) => a.questionId).sort()).toEqual([
      'q1',
      'q2',
    ]);
  });

  it('shows the server error on a failed submission, keeps the answers and can try again', async () => {
    let calls = 0;
    const { user } = await startQuiz({
      'POST /api/quizzes/math-practice/submissions': () =>
        ++calls === 1
          ? json({ error: 'participantName must be a non-empty string.' }, 400)
          : json(
              {
                id: 's1',
                quizId: 'math-practice',
                participantName: 'Sam',
                answers: [],
                score: 2,
                total: 2,
                submittedAt: 'x',
              },
              201,
            ),
    });
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Oops! We could not save your score. Please try again.');
    expect(alert).toHaveTextContent('participantName must be a non-empty string.');
    expect(screen.getAllByRole('radio')[0]).toBeChecked();

    await user.click(within(document.body).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You got 2 out of 2')).toBeInTheDocument();
  });
});

describe('QuestionPage after Finish', () => {
  it('sends the player back to the result instead of allowing a second submission', async () => {
    const submission = {
      id: 's1',
      quizId: 'math-practice',
      participantName: 'Sam',
      answers: [],
      score: 2,
      total: 2,
      submittedAt: '2026-01-01T00:00:00.000Z',
    };
    const { user, fetchMock } = await startQuiz({
      'POST /api/quizzes/math-practice/submissions': () => json(submission, 201),
    });
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getAllByRole('radio')[0]!);
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    await screen.findByText('You got 2 out of 2');

    await user.click(screen.getByRole('button', { name: 'test: previous page' }));

    expect(await screen.findByText('You got 2 out of 2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeInTheDocument();
    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
    expect(posts).toHaveLength(1);
  });
});
