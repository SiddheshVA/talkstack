import type { Page } from '@playwright/test'
import { json, mockApi } from './support'

/*
 * Fakes for conversation tests and screenshots: a stateful conversation API (every turn is an AI call) and
 * browser speech (speechSynthesis records what it says; SpeechRecognition hears a fixed phrase).
 */

export const OPENING = 'Hi! Let’s talk about code reviews. How does your team do them?'
export const TOPIC = 'Code reviews: what makes them useful'

interface Correction {
  type: string
  originalText: string
  correctedText: string
  explanation: string | null
}

export interface TurnScript {
  reply: string
  corrections: Correction[]
  fillerWords: string[]
  dailyWordsUsed: string[]
}

/** The default script: easy-to-assert replies, one correction, a filler word and a daily word in turn 1. */
export const TEST_SCRIPT = (turn: number): TurnScript => ({
  reply: `Reply ${turn}: tell me more about that.`,
  corrections:
    turn === 1
      ? [
          {
            type: 'GRAMMAR',
            originalText: 'we does',
            correctedText: 'we do',
            explanation: 'Use “do” with “we”.',
          },
        ]
      : [],
  fillerWords: turn === 1 ? ['um'] : [],
  dailyWordsUsed: turn === 1 ? ['catch up'] : [],
})

/** A believable conversation for screenshots. */
export const SHOWCASE_SCRIPT = (turn: number): TurnScript =>
  [
    {
      reply: 'That sounds like a healthy process. When you review a pull request, what do you look at first?',
      corrections: [
        {
          type: 'GRAMMAR',
          originalText: 'we does',
          correctedText: 'we do',
          explanation: 'Use “do” with “we”.',
        },
        {
          type: 'WORD_CHOICE',
          originalText: 'give approve',
          correctedText: 'approve it',
          explanation: '“Approve” is the verb here; no “give”.',
        },
      ],
      fillerWords: ['basically'],
      dailyWordsUsed: [],
    },
    {
      reply:
        'Tests first makes a lot of sense. How do you handle a review when you disagree with the author?',
      corrections: [
        {
          type: 'GRAMMAR',
          originalText: 'can not trust',
          correctedText: 'can’t trust',
          explanation: 'Write “cannot” or “can’t” as one word.',
        },
      ],
      fillerWords: [],
      dailyWordsUsed: ['catch up'],
    },
  ][turn - 1] ?? TEST_SCRIPT(turn)

export interface FakeConversationOptions {
  /** Answer 503 to this user turn once (1-based). */
  busyOnTurn?: number
  /** Answer "already ended" to every message. */
  endedByServer?: boolean
  script?: (turn: number) => TurnScript
}

export function fakeConversationApi(page: Page, options: FakeConversationOptions = {}) {
  const script = options.script ?? TEST_SCRIPT
  const messages: { sender: 'AI' | 'USER'; text: string; createdAt: string }[] = []
  const corrections: Correction[] = []
  let busyServed = false
  let ended = false

  const session = () => ({
    sessionId: 900,
    topic: TOPIC,
    ended,
    startedAt: '2026-10-10T10:00:00',
    endedAt: ended ? '2026-10-10T10:06:00' : null,
    durationSeconds: ended ? 360 : null,
    userMessageCount: messages.filter((m) => m.sender === 'USER').length,
    fluencyScore: ended ? 62 : null,
    grammarScore: ended ? 54 : null,
    vocabularyScore: ended ? 58 : null,
    summary: ended
      ? 'You keep the conversation going well and explain your team’s process clearly. Watch subject-verb agreement with “we”.'
      : null,
    strengths: ended ? ['Keeps the conversation going', 'Clear technical vocabulary'] : [],
    weaknesses: ended ? ['Subject-verb agreement', 'Filler words like “basically”'] : [],
    fillerWordCount: ended ? 1 : null,
    wordsPerMinute: ended ? 118 : null,
  })

  return Promise.all([
    mockApi(page, '/api/conversations/start', async (route) => {
      messages.push({ sender: 'AI', text: OPENING, createdAt: '2026-10-10T10:00:00' })
      await route.fulfill(json(201, { sessionId: 900, topic: TOPIC, openingMessage: OPENING }))
    }),
    mockApi(page, '/api/conversations/900/messages', async (route) => {
      if (options.endedByServer) {
        await route.fulfill(json(409, { status: 409, message: 'This conversation has already ended' }))
        return
      }
      const turn = messages.filter((m) => m.sender === 'USER').length + 1
      if (options.busyOnTurn === turn && !busyServed) {
        busyServed = true
        await route.fulfill(json(503, { status: 503, message: 'The coach is busy right now.' }))
        return
      }
      const { text } = route.request().postDataJSON() as { text: string }
      const step = script(turn)
      messages.push({ sender: 'USER', text, createdAt: '2026-10-10T10:01:00' })
      messages.push({ sender: 'AI', text: step.reply, createdAt: '2026-10-10T10:01:02' })
      corrections.push(...step.corrections)
      await route.fulfill(json(200, { ...step, userMessagesLeft: 30 - turn }))
    }),
    mockApi(page, '/api/conversations/900/end', async (route) => {
      ended = true
      await route.fulfill(json(200, { session: session(), currentStreak: 7 }))
    }),
    mockApi(page, '/api/conversations/900', (route) =>
      route.fulfill(json(200, { session: session(), messages, corrections })),
    ),
    mockApi(page, '/api/conversations', (route) => {
      const past = [
        {
          ...session(),
          ended: true,
          fluencyScore: 62,
          grammarScore: 54,
          vocabularyScore: 58,
          durationSeconds: 360,
        },
        {
          sessionId: 812,
          topic: 'A bug that was hard to find',
          ended: true,
          startedAt: '2026-10-08T19:20:00',
          durationSeconds: 540,
          fluencyScore: 58,
          grammarScore: 50,
          vocabularyScore: 55,
        },
      ].slice(messages.length ? 0 : 1)
      return route.fulfill(
        json(200, { content: past, page: 0, size: 10, totalElements: past.length, totalPages: 1 }),
      )
    }),
  ])
}

/**
 * Fake browser speech: what the coach "says" is collected in window.__spoken; each utterance "ends" after
 * `speakMs` (a very large value keeps the coach speaking, for screenshots).
 */
export function installFakeSpeech(speakMs = 300) {
  const spoken: string[] = []
  Object.assign(window, { __spoken: spoken })
  class Utterance {
    text: string
    onend: (() => void) | null = null
    onerror: (() => void) | null = null
    voice = null
    lang = ''
    rate = 1
    pitch = 1
    constructor(text: string) {
      this.text = text
    }
  }
  let current: Utterance | null = null
  const synth = {
    getVoices: () => [{ name: 'Google UK English Female', lang: 'en-GB', localService: false }],
    speak(u: Utterance) {
      current = u
      spoken.push(u.text)
      setTimeout(() => {
        if (current === u) u.onend?.()
      }, speakMs)
    },
    cancel() {
      const u = current
      current = null
      u?.onend?.()
    },
    addEventListener() {},
    removeEventListener() {},
  }
  // speechSynthesis is a read-only getter on window: assigning to it silently does nothing
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true })
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true })
}

/** A SpeechRecognition that hears `final` (then `interim`, still being spoken) and ends when stopped. */
export function installFakeRecognition(phrases: { final: string; interim?: string }) {
  class FakeRecognition {
    lang = ''
    continuous = false
    interimResults = false
    maxAlternatives = 1
    onstart: (() => void) | null = null
    onresult: ((event: unknown) => void) | null = null
    onerror: (() => void) | null = null
    onend: (() => void) | null = null
    start() {
      const result = (text: string, isFinal: boolean) => Object.assign([{ transcript: text }], { isFinal })
      setTimeout(() => this.onstart?.(), 20)
      setTimeout(() => {
        const results = [result(phrases.final, true)]
        this.onresult?.({ resultIndex: 0, results: Object.assign(results, { length: 1 }) })
      }, 150)
      if (phrases.interim) {
        setTimeout(() => {
          const results = [result(phrases.final, true), result(phrases.interim!, false)]
          this.onresult?.({ resultIndex: 1, results: Object.assign(results, { length: 2 }) })
        }, 350)
      }
    }
    stop() {
      setTimeout(() => this.onend?.(), 20)
    }
    abort() {
      this.onend?.()
    }
  }
  Object.defineProperty(window, 'webkitSpeechRecognition', { value: FakeRecognition, configurable: true })
  Object.defineProperty(window, 'SpeechRecognition', { value: FakeRecognition, configurable: true })
}
