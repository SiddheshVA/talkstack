import { describe, expect, it } from 'vitest'
import type { InterviewAnswer, InterviewDetail, InterviewStart } from '@/api/types'
import {
  initialInterview,
  interviewReducer as reduce,
  questionNumber,
  type InterviewState,
} from './interview-machine'

const start = (mode: 'PRACTICE' | 'MOCK' = 'PRACTICE'): InterviewStart => ({
  sessionId: 5,
  role: 'Java Backend Developer',
  roundType: 'TECHNICAL',
  difficulty: 'JUNIOR',
  mode,
  questionCount: 3,
  greeting: 'Welcome to the technical round.',
  firstQuestion: 'What is a HashMap?',
})

const answer = (overrides: Partial<InterviewAnswer> = {}): InterviewAnswer => ({
  nextQuestion: 'What happens when two threads write to it?',
  isFollowUp: true,
  interviewComplete: false,
  mainQuestionsAnswered: 1,
  questionCount: 3,
  evaluation: {
    contentScore: 6,
    contentFeedback: 'Mostly right.',
    communicationFeedback: 'Clear.',
    improvedAnswer: 'A HashMap stores key-value pairs...',
  },
  corrections: [
    { type: 'GRAMMAR', originalText: 'HashMap are', correctedText: 'HashMap is', explanation: null },
  ],
  fillerWords: ['um'],
  dailyWordsUsed: [],
  ...overrides,
})

const started = (mode: 'PRACTICE' | 'MOCK' = 'PRACTICE', speak = false): InterviewState =>
  reduce(initialInterview(), { type: 'started', start: start(mode), speak })

const answered = (state: InterviewState, response: InterviewAnswer, speak = false) =>
  reduce(
    reduce(state, { type: 'sent', text: 'HashMap are a key value store.', id: `u${state.answers.length}` }),
    {
      type: 'sendSucceeded',
      response,
      speak,
    },
  )

describe('interviewReducer', () => {
  it('starts with the greeting and the first question', () => {
    const state = started('PRACTICE', true)
    expect(state.messages.map((m) => m.text)).toEqual([
      'Welcome to the technical round.',
      'What is a HashMap?',
    ])
    expect(state.currentQuestion).toBe('What is a HashMap?')
    expect(state.phase).toBe('ai-speaking')
    expect(questionNumber(state)).toBe(1)
  })

  it('PRACTICE: an answer shows its feedback first; "continue" moves to the follow-up', () => {
    let state = answered(started(), answer())
    expect(state.phase).toBe('feedback')
    expect(state.answers[0]).toMatchObject({
      question: 'What is a HashMap?',
      isFollowUp: false,
      evaluation: expect.objectContaining({ contentScore: 6 }),
      fillerWords: ['um'],
    })
    expect(state.messages.at(-1)).toMatchObject({
      text: 'What happens when two threads write to it?',
      badge: 'Follow-up',
    })
    // A follow-up belongs to question 1
    expect(questionNumber(state)).toBe(1)
    // No answers while the feedback is on screen
    expect(reduce(state, { type: 'sent', text: 'Too early', id: 'x' })).toBe(state)

    state = reduce(state, { type: 'continued', speak: true })
    expect(state.phase).toBe('ai-speaking')
    expect(state.isFollowUp).toBe(true)
  })

  it('MOCK: no evaluation, straight to the next question', () => {
    const state = answered(
      started('MOCK'),
      answer({
        evaluation: undefined,
        corrections: undefined,
        fillerWords: undefined,
        isFollowUp: false,
        nextQuestion: 'Q2?',
      }),
      true,
    )
    expect(state.phase).toBe('ai-speaking')
    expect(state.answers[0]!.evaluation).toBeNull()
    expect(state.answers[0]!.corrections).toEqual([])
    expect(questionNumber(state)).toBe(2)
  })

  it('the last answer leads to the closing remark, and no more answers', () => {
    const state = answered(
      started('MOCK'),
      answer({
        interviewComplete: true,
        isFollowUp: false,
        mainQuestionsAnswered: 3,
        nextQuestion: 'Thanks, that’s all.',
      }),
    )
    expect(state.phase).toBe('closing')
    expect(state.complete).toBe(true)
    expect(state.messages.at(-1)).not.toHaveProperty('badge')
    expect(reduce(state, { type: 'sent', text: 'One more thing', id: 'x' })).toBe(state)
    expect(reduce(state, { type: 'recordStarted' }).phase).toBe('closing')
  })

  it('a failed answer goes back into the input (shared turn flow)', () => {
    let state = reduce(started(), { type: 'sent', text: 'My answer', id: 'u1' })
    state = reduce(state, { type: 'sendFailed', error: { kind: 'busy', message: 'Busy' } })
    expect(state.draft).toBe('My answer')
    expect(state.phase).toBe('idle')
  })
})

describe('restoring an interview', () => {
  const detail: InterviewDetail = {
    session: {
      sessionId: 8,
      role: 'Frontend Developer',
      roundType: 'HR',
      difficulty: 'FRESHER',
      mode: 'PRACTICE',
      questionCount: 3,
      mainQuestionsAnswered: 1,
      ended: false,
      startedAt: '2026-10-10T10:00:00',
      endedAt: null,
      durationSeconds: null,
      contentScore: null,
      fluencyScore: null,
      grammarScore: null,
      vocabularyScore: null,
      summary: null,
      strengths: [],
      weaknesses: [],
      improvementTips: [],
      fillerWordCount: null,
      wordsPerMinute: null,
    },
    messages: [
      { sender: 'AI', text: 'Welcome.', createdAt: '2026-10-10T10:00:00' },
      { sender: 'AI', text: 'Tell me about yourself.', createdAt: '2026-10-10T10:00:00' },
      { sender: 'USER', text: 'I am a fresher and I has built two apps.', createdAt: '2026-10-10T10:01:00' },
      { sender: 'AI', text: 'What was the hardest part?', createdAt: '2026-10-10T10:01:05' },
    ],
    answers: [
      {
        question: 'Tell me about yourself.',
        isFollowUp: false,
        answer: 'I am a fresher and I has built two apps.',
        evaluation: {
          contentScore: 5,
          contentFeedback: 'Add detail.',
          communicationFeedback: 'Clear.',
          improvedAnswer: 'I am...',
        },
      },
    ],
    corrections: [
      { type: 'GRAMMAR', originalText: 'I has built', correctedText: 'I have built', explanation: null },
    ],
  }

  it('rebuilds the transcript, answers and the current question', () => {
    const state = reduce(initialInterview(), { type: 'restored', detail })
    expect(state.sessionId).toBe(8)
    expect(state.currentQuestion).toBe('What was the hardest part?')
    expect(state.mainAnswered).toBe(1)
    expect(state.phase).toBe('idle')
    expect(state.answers).toEqual([
      expect.objectContaining({
        question: 'Tell me about yourself.',
        evaluation: expect.objectContaining({ contentScore: 5 }),
        corrections: [expect.objectContaining({ correctedText: 'I have built' })],
      }),
    ])
  })

  it('a MOCK interview has no evaluations yet; the question comes from the transcript', () => {
    const state = reduce(initialInterview(), {
      type: 'restored',
      detail: { ...detail, session: { ...detail.session, mode: 'MOCK' }, answers: null, corrections: null },
    })
    expect(state.answers[0]).toMatchObject({
      question: 'Tell me about yourself.',
      evaluation: null,
      corrections: [],
    })
  })
})
