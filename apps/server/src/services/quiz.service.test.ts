import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { Quiz } from 'shared-types';
import { InMemoryQuizDao, InMemorySubmissionDao, sampleQuiz, textQuiz } from '../test-helpers.ts';
import { NotFoundError, ValidationError } from './errors.ts';
import { QuizService } from './quiz.service.ts';

describe('QuizService', () => {
  let submissionDao: InMemorySubmissionDao;
  let service: QuizService;

  beforeEach(() => {
    submissionDao = new InMemorySubmissionDao();
    service = new QuizService(new InMemoryQuizDao(), submissionDao);
  });

  it('lists quiz summaries with a question count', async () => {
    const list = await service.listQuizzes();
    assert.deepEqual(list, [
      {
        id: 'sample',
        title: 'Sample',
        description: 'A tiny quiz for tests.',
        questionCount: 2,
      },
    ]);
  });

  it('returns a public quiz without correct answers', async () => {
    const quiz = await service.getQuiz('sample');
    assert.equal(quiz.questions.length, 2);
    assert.ok(!JSON.stringify(quiz).includes('correctChoiceId'));
  });

  it('throws NotFoundError for an unknown quiz', async () => {
    await assert.rejects(service.getQuiz('nope'), NotFoundError);
    await assert.rejects(
      service.submit('nope', { participantName: 'Sam', answers: [] }),
      NotFoundError,
    );
  });

  describe('scoring', () => {
    it('scores all correct answers', async () => {
      const result = await service.submit('sample', {
        participantName: 'Sam',
        answers: [
          { questionId: 'q1', choiceId: 'b' },
          { questionId: 'q2', choiceId: 'a' },
        ],
      });
      assert.equal(result.score, 2);
      assert.equal(result.total, 2);
    });

    it('scores zero when every answer is wrong', async () => {
      const result = await service.submit('sample', {
        participantName: 'Sam',
        answers: [
          { questionId: 'q1', choiceId: 'a' },
          { questionId: 'q2', choiceId: 'b' },
        ],
      });
      assert.equal(result.score, 0);
    });

    it('counts unanswered questions as wrong', async () => {
      const result = await service.submit('sample', {
        participantName: 'Sam',
        answers: [{ questionId: 'q1', choiceId: 'b' }],
      });
      assert.equal(result.score, 1);
      assert.equal(result.total, 2);
    });

    it('stores the submission with an id and a timestamp', async () => {
      const result = await service.submit('sample', { participantName: '  Sam  ', answers: [] });
      assert.equal(submissionDao.saved.length, 1);
      assert.equal(submissionDao.saved[0]?.id, result.id);
      assert.equal(result.participantName, 'Sam');
      assert.equal(result.quizId, 'sample');
      assert.equal(new Date(result.submittedAt).toISOString(), result.submittedAt);
    });
  });

  describe('validation', () => {
    const bad: [string, unknown][] = [
      ['a body that is not an object', 'hello'],
      ['a missing participantName', { answers: [] }],
      ['an empty participantName', { participantName: '   ', answers: [] }],
      ['a participantName that is not a string', { participantName: 5, answers: [] }],
      ['a participantName that is too long', { participantName: 'x'.repeat(51), answers: [] }],
      ['answers that are not an array', { participantName: 'Sam', answers: 'x' }],
      [
        'an answer with missing fields',
        { participantName: 'Sam', answers: [{ questionId: 'q1' }] },
      ],
      ['an answer without a questionId', { participantName: 'Sam', answers: [{ choiceId: 'a' }] }],
      [
        'an unknown questionId',
        { participantName: 'Sam', answers: [{ questionId: 'q9', choiceId: 'a' }] },
      ],
      [
        'an unknown choiceId',
        { participantName: 'Sam', answers: [{ questionId: 'q1', choiceId: 'z' }] },
      ],
      [
        'a question answered twice',
        {
          participantName: 'Sam',
          answers: [
            { questionId: 'q1', choiceId: 'a' },
            { questionId: 'q1', choiceId: 'b' },
          ],
        },
      ],
    ];

    for (const [name, body] of bad) {
      it(`rejects ${name}`, async () => {
        await assert.rejects(service.submit('sample', body), ValidationError);
        assert.equal(submissionDao.saved.length, 0);
      });
    }
  });
});

describe('QuizService with typed-answer questions', () => {
  let submissionDao: InMemorySubmissionDao;
  let service: QuizService;

  beforeEach(() => {
    submissionDao = new InMemorySubmissionDao();
    service = new QuizService(new InMemoryQuizDao([textQuiz]), submissionDao);
  });

  it('sends text questions to the client without the accepted answers', async () => {
    const quiz = await service.getQuiz('numbers');
    assert.deepEqual(quiz.questions[0], { type: 'text', id: 't1', text: 'What is half of 1?' });
    assert.equal(quiz.questions[2]?.type, 'choice');
    assert.ok(!JSON.stringify(quiz).includes('acceptedAnswers'));
    assert.ok(!JSON.stringify(quiz).includes('correctChoiceId'));
  });

  it('treats a stored question without a type as multiple choice', async () => {
    const legacy: Record<string, unknown> = { ...sampleQuiz.questions[0] };
    delete legacy.type;
    const legacyQuiz = { ...sampleQuiz, id: 'legacy', questions: [legacy] } as unknown as Quiz;
    service = new QuizService(new InMemoryQuizDao([legacyQuiz]), submissionDao);

    const quiz = await service.getQuiz('legacy');
    assert.equal(quiz.questions[0]?.type, 'choice');
    const result = await service.submit('legacy', {
      participantName: 'Sam',
      answers: [{ questionId: 'q1', choiceId: 'b' }],
    });
    assert.equal(result.score, 1);
  });

  it('scores typed answers in equivalent formats and mixes them with choice answers', async () => {
    const result = await service.submit('numbers', {
      participantName: 'Sam',
      answers: [
        { questionId: 't1', text: ' .5 ' },
        { questionId: 't2', text: '15.0' },
        { questionId: 'c1', choiceId: 'a' },
      ],
    });
    assert.equal(result.score, 3);
    assert.equal(result.total, 3);
  });

  it('accepts a format listed for the question and rejects wrong answers', async () => {
    const result = await service.submit('numbers', {
      participantName: 'Sam',
      answers: [
        { questionId: 't1', text: '1/2' },
        { questionId: 't2', text: '16' },
      ],
    });
    assert.equal(result.score, 1);
  });

  it('stores the typed answer trimmed', async () => {
    await service.submit('numbers', {
      participantName: 'Sam',
      answers: [{ questionId: 't2', text: '  15  ' }],
    });
    assert.deepEqual(submissionDao.saved[0]?.answers, [{ questionId: 't2', text: '15' }]);
  });

  const bad: [string, unknown][] = [
    ['an empty text answer', [{ questionId: 't1', text: '' }]],
    ['a whitespace-only text answer', [{ questionId: 't1', text: '   ' }]],
    ['a text answer that is not a string', [{ questionId: 't1', text: 5 }]],
    ['a text answer that is too long', [{ questionId: 't1', text: '1'.repeat(51) }]],
    ['a choiceId for a text question', [{ questionId: 't1', choiceId: 'a' }]],
    ['a text answer for a choice question', [{ questionId: 'c1', text: '9' }]],
    [
      'a text question answered twice',
      [
        { questionId: 't1', text: '0.5' },
        { questionId: 't1', text: '1/2' },
      ],
    ],
  ];
  for (const [name, answers] of bad) {
    it(`rejects ${name}`, async () => {
      await assert.rejects(
        service.submit('numbers', { participantName: 'Sam', answers }),
        ValidationError,
      );
      assert.equal(submissionDao.saved.length, 0);
    });
  }
});
