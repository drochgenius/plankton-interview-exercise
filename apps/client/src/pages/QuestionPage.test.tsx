import { screen, within } from '@testing-library/react';
import { json, mockFetch, quiz, renderApp, textQuiz } from '../test-utils';

afterEach(() => vi.unstubAllGlobals());

const quizRoute = { 'GET /api/quizzes/math-practice': () => json(quiz) };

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

describe('QuestionPage with typed-answer (math) questions', () => {
  const textRoute = { 'GET /api/quizzes/number-practice': () => json(textQuiz) };
  const savedSubmission = (score: number) =>
    json(
      {
        id: 's1',
        quizId: 'number-practice',
        participantName: 'Sam',
        answers: [],
        score,
        total: 2,
        submittedAt: '2026-01-01T00:00:00.000Z',
      },
      201,
    );

  async function startTextQuiz(routes: Record<string, () => Response | Promise<Response>> = {}) {
    const fetchMock = mockFetch({ ...textRoute, ...routes });
    const user = renderApp('/quizzes/number-practice');
    await user.type(await screen.findByLabelText('Your name'), 'Sam');
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));
    await screen.findByText(/Question 1 of 2/);
    return { user, fetchMock };
  }

  /** The text of the question on screen, which is also the accessible name of the field. */
  const field = () => screen.getByRole('textbox', { name: /^What is/ });

  it('shows a text field labelled by the question instead of choices', async () => {
    await startTextQuiz();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    // Questions are shuffled, so the field is named after whichever one comes first.
    const labelled = textQuiz.questions.filter((q) =>
      screen.queryByRole('textbox', { name: q.text }),
    );
    expect(labelled).toHaveLength(1);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeInTheDocument();
  });

  it('puts the keyboard focus in the field', async () => {
    await startTextQuiz();
    expect(field()).toHaveFocus();
  });

  it('keeps Submit disabled with a hint linked to the field while the answer is empty', async () => {
    const { user } = await startTextQuiz();
    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(submit).toBeDisabled();
    expect(field()).toHaveAccessibleDescription('Type an answer to go on.');

    await user.type(field(), '   ');
    expect(submit).toBeDisabled();
    await user.keyboard('{Enter}');
    expect(screen.getByText(/Question 1 of 2/)).toBeInTheDocument();

    await user.type(field(), '4');
    expect(submit).toBeEnabled();
    expect(screen.queryByText('Type an answer to go on.')).not.toBeInTheDocument();
    expect(field()).not.toHaveAccessibleDescription();
  });

  it('does not record or move on while typing, only on Submit', async () => {
    const { user } = await startTextQuiz();
    await user.type(field(), '4');
    expect(screen.getByText(/Question 1 of 2/)).toBeInTheDocument();
    expect(field()).toHaveValue('4');

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(await screen.findByText(/Question 2 of 2/)).toBeInTheDocument();
  });

  it('submits on Enter and focuses an empty field for the next question', async () => {
    const { user } = await startTextQuiz();
    await user.type(field(), '4{Enter}');

    expect(await screen.findByText(/Question 2 of 2/)).toBeInTheDocument();
    expect(field()).toHaveValue('');
    expect(field()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
  });

  it('submits the typed answers after the last question and shows the score', async () => {
    const { user, fetchMock } = await startTextQuiz({
      'POST /api/quizzes/number-practice/submissions': () => savedSubmission(1),
    });
    await user.type(field(), ' 4 {Enter}');
    await screen.findByText(/Question 2 of 2/);
    await user.type(field(), '.5');
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('You got 1 out of 2')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(post[1]!.body as string);
    const answers = [...body.answers].sort((a, b) => a.questionId.localeCompare(b.questionId));
    expect(answers).toHaveLength(2);
    expect(answers.every((a: { text?: string; choiceId?: string }) => a.text && !a.choiceId)).toBe(
      true,
    );
    expect(answers.map((a: { text: string }) => a.text).sort()).toEqual(['.5', '4']);
  });

  it('keeps the last answer read-only after a failed save and can try again', async () => {
    let calls = 0;
    const { user, fetchMock } = await startTextQuiz({
      'POST /api/quizzes/number-practice/submissions': () =>
        ++calls === 1 ? json({ error: 'Server is busy.' }, 503) : savedSubmission(2),
    });
    await user.type(field(), '4{Enter}');
    await screen.findByText(/Question 2 of 2/);
    await user.type(field(), '0.5{Enter}');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Oops! We could not save your score. Please try again.');
    expect(field()).toHaveValue('0.5');
    expect(field()).toHaveAttribute('readonly');
    await user.type(field(), '9');
    expect(field()).toHaveValue('0.5');

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('You got 2 out of 2')).toBeInTheDocument();

    const posts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
    expect(posts).toHaveLength(2);
    const second = JSON.parse(posts[1]![1]!.body as string);
    expect(second.answers.map((a: { text: string }) => a.text).sort()).toEqual(['0.5', '4']);
  });
});
