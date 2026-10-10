import { describe, expect, it } from 'vitest'
import type { ConversationDetail, ConversationTurn } from '@/api/types'
import {
  assignCorrections,
  conversationReducer as reduce,
  initialState,
  markCorrections,
  turnsUsed,
  type ConversationState,
} from './conversation-machine'

const started = (speak = true): ConversationState =>
  reduce(initialState(0, ''), {
    type: 'started',
    sessionId: 7,
    topic: 'Code reviews',
    opening: 'Hi Priya!',
    speak,
  })

const turn = (overrides: Partial<ConversationTurn> = {}): ConversationTurn => ({
  reply: 'Nice. What do you look for first?',
  corrections: [
    { type: 'GRAMMAR', originalText: 'we does', correctedText: 'we do', explanation: 'Use "do" with "we".' },
  ],
  fillerWords: ['um'],
  dailyWordsUsed: ['trade-off'],
  userMessagesLeft: 29,
  ...overrides,
})

describe('conversationReducer: turn flow', () => {
  it('starts with the coach speaking (or waiting when the voice is muted)', () => {
    const state = started()
    expect(state.phase).toBe('ai-speaking')
    expect(state.messages).toEqual([{ id: 'ai-0', sender: 'AI', text: 'Hi Priya!' }])
    expect(state.messagesLeft).toBe(30)
    expect(started(false).phase).toBe('idle')
  })

  it('speech ending hands the turn to the user', () => {
    expect(reduce(started(), { type: 'speechEnded' }).phase).toBe('idle')
  })

  it('recording -> review with the transcript; an empty recording goes back to idle', () => {
    let state = reduce(reduce(started(), { type: 'speechEnded' }), { type: 'recordStarted' })
    expect(state.phase).toBe('recording')
    expect(reduce(state, { type: 'recordStopped', text: '  ' }).phase).toBe('idle')
    state = reduce(state, { type: 'recordStopped', text: 'We does code reviews' })
    expect(state.phase).toBe('review')
    expect(state.draft).toBe('We does code reviews')
  })

  it('never records while sending or scoring', () => {
    const sending = reduce(started(false), { type: 'sent', text: 'Hello there', id: 'u1' })
    expect(reduce(sending, { type: 'recordStarted' }).phase).toBe('sending')
    const ending = reduce(started(false), { type: 'endRequested' })
    expect(reduce(ending, { type: 'recordStarted' }).phase).toBe('ending')
  })

  it('sending adds the message at once, then the reply and the turn notes', () => {
    let state = reduce(started(false), { type: 'sent', text: ' We does code reviews ', id: 'u1' })
    expect(state.phase).toBe('sending')
    expect(state.draft).toBe('')
    expect(state.messages.at(-1)).toMatchObject({
      sender: 'USER',
      text: 'We does code reviews',
      pending: true,
    })

    state = reduce(state, { type: 'sendSucceeded', response: turn(), speak: true })
    expect(state.phase).toBe('ai-speaking')
    expect(state.messages.map((m) => m.sender)).toEqual(['AI', 'USER', 'AI'])
    expect(state.messages[1]).toMatchObject({ pending: false, turn: 1 })
    expect(state.turns).toEqual([
      expect.objectContaining({
        turn: 1,
        messageId: 'u1',
        fillerWords: ['um'],
        dailyWordsUsed: ['trade-off'],
      }),
    ])
    expect(turnsUsed(state)).toBe(1)
  })

  it('a failed send puts the text back into the input and shows the error', () => {
    let state = reduce(started(false), { type: 'sent', text: 'Keep this message', id: 'u1' })
    state = reduce(state, { type: 'sendFailed', error: { kind: 'busy', message: 'The coach is busy.' } })
    expect(state.phase).toBe('idle')
    expect(state.draft).toBe('Keep this message')
    expect(state.messages).toHaveLength(1)
    expect(state.error).toEqual({ kind: 'busy', message: 'The coach is busy.' })
  })

  it('ignores empty messages, double sends and sends after the limit', () => {
    const base = started(false)
    expect(reduce(base, { type: 'sent', text: '   ', id: 'u1' })).toBe(base)
    const sending = reduce(base, { type: 'sent', text: 'One', id: 'u1' })
    expect(reduce(sending, { type: 'sent', text: 'Two', id: 'u2' })).toBe(sending)
    const full = { ...base, messagesLeft: 0 }
    expect(reduce(full, { type: 'sent', text: 'More', id: 'u3' })).toBe(full)
  })

  it('ending: blocked while a reply is on its way; a failure returns to the conversation', () => {
    const sending = reduce(started(false), { type: 'sent', text: 'One', id: 'u1' })
    expect(reduce(sending, { type: 'endRequested' }).phase).toBe('sending')
    const ending = reduce(started(false), { type: 'endRequested' })
    expect(ending.phase).toBe('ending')
    const failed = reduce(ending, { type: 'endFailed', error: { kind: 'busy', message: 'Busy' } })
    expect(failed.phase).toBe('idle')
    expect(failed.error?.kind).toBe('busy')
  })
})

describe('restoring after a refresh', () => {
  const detail: ConversationDetail = {
    session: {
      sessionId: 9,
      topic: 'Code reviews',
      ended: false,
      startedAt: '2026-10-10T10:00:00',
      endedAt: null,
      durationSeconds: null,
      userMessageCount: 2,
      fluencyScore: null,
      grammarScore: null,
      vocabularyScore: null,
      summary: null,
      strengths: [],
      weaknesses: [],
      fillerWordCount: null,
      wordsPerMinute: null,
    },
    messages: [
      { sender: 'AI', text: 'Hi!', createdAt: '2026-10-10T10:00:00' },
      { sender: 'USER', text: 'We does code reviews daily.', createdAt: '2026-10-10T10:01:00' },
      { sender: 'AI', text: 'Nice.', createdAt: '2026-10-10T10:01:02' },
      { sender: 'USER', text: 'I have fixed it yesterday.', createdAt: '2026-10-10T10:02:00' },
      { sender: 'AI', text: 'Good.', createdAt: '2026-10-10T10:02:02' },
    ],
    corrections: [
      { type: 'GRAMMAR', originalText: 'we does', correctedText: 'we do', explanation: null },
      { type: 'GRAMMAR', originalText: 'I have fixed', correctedText: 'I fixed', explanation: null },
    ],
  }

  it('rebuilds messages, turns and the remaining count, waiting for the user', () => {
    const state = reduce(initialState(0, ''), { type: 'restored', detail })
    expect(state.sessionId).toBe(9)
    expect(state.phase).toBe('idle')
    expect(state.messagesLeft).toBe(28)
    expect(state.messages.filter((m) => m.sender === 'USER').map((m) => m.turn)).toEqual([1, 2])
    expect(state.turns.map((t) => t.corrections.map((c) => c.correctedText))).toEqual([
      ['we do'],
      ['I fixed'],
    ])
  })

  it('assigns each correction to the message that contains it', () => {
    const state = reduce(initialState(0, ''), { type: 'restored', detail })
    expect(assignCorrections(state.messages, [...detail.corrections].reverse())[1]!.corrections).toHaveLength(
      1,
    )
  })
})

describe('markCorrections', () => {
  const corrections = [
    { type: 'GRAMMAR' as const, originalText: 'we does', correctedText: 'we do', explanation: null },
    {
      type: 'WORD_CHOICE' as const,
      originalText: 'do a mistake',
      correctedText: 'make a mistake',
      explanation: null,
    },
  ]

  it('splits text into plain and corrected phrases, case-insensitively', () => {
    expect(markCorrections('Sometimes We does do a mistake.', 3, corrections)).toEqual([
      { text: 'Sometimes ' },
      { text: 'We does', key: '3-0' },
      { text: ' ' },
      { text: 'do a mistake', key: '3-1' },
      { text: '.' },
    ])
  })

  it('leaves text without matches alone', () => {
    expect(markCorrections('All good here.', 1, corrections)).toEqual([{ text: 'All good here.' }])
  })
})
