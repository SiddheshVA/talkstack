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

export interface FakeInterviewOptions {
  /** Answer 503 to this answer once (1-based). */
  busyOnAnswer?: number
}

/**
 * A stateful interview API: the first answer gets a follow-up; then one main question per answer until the
 * question count is reached. PRACTICE answers come back with an evaluation; MOCK only at the end.
 */
export function fakeInterviewApi(page: Page, options: FakeInterviewOptions = {}) {
  let setup = {
    role: 'Java Backend Developer',
    roundType: 'TECHNICAL',
    difficulty: 'JUNIOR',
    mode: 'PRACTICE',
    questionCount: 3,
  }
  /** Bodies of POST /start, and the filters of each GET /api/interviews. */
  const starts: Record<string, unknown>[] = []
  const listQueries: { role: string | null; roundType: string | null }[] = []
  const messages: { sender: 'AI' | 'USER'; text: string; createdAt: string }[] = []
  const answers: {
    question: string
    isFollowUp: boolean
    answer: string
    evaluation: Record<string, unknown>
  }[] = []
  let mainAnswered = 0
  let isFollowUp = false
  let current = ''
  let ended = false
  let busyServed = false

  const evaluation = (n: number) => ({
    contentScore: n === 1 ? 4 : 7,
    contentFeedback: n === 1 ? 'You named the idea but not how it works.' : 'Correct and well organised.',
    communicationFeedback: 'Clear and calm. Use shorter sentences.',
    improvedAnswer: `Stronger answer ${n}: start with the definition, then give an example from your project.`,
  })

  const session = () => ({
    sessionId: 700,
    ...setup,
    mainQuestionsAnswered: mainAnswered,
    ended,
    startedAt: '2026-10-10T11:00:00',
    endedAt: ended ? '2026-10-10T11:12:00' : null,
    durationSeconds: ended ? 720 : null,
    contentScore: ended ? 64 : null,
    fluencyScore: ended ? 60 : null,
    grammarScore: ended ? 55 : null,
    vocabularyScore: ended ? 62 : null,
    summary: ended ? 'You explain concepts clearly. Add concrete examples to show depth.' : null,
    strengths: ended ? ['Clear explanations'] : [],
    weaknesses: ended ? ['Concrete examples'] : [],
    improvementTips: ended
      ? ['Lead with a one-line answer', 'Add one example from your work', 'Pause instead of “um”']
      : [],
    fillerWordCount: ended ? 2 : null,
    wordsPerMinute: null,
  })

  const corrections = [
    {
      type: 'GRAMMAR',
      originalText: 'HashMap are',
      correctedText: 'HashMap is',
      explanation: '“HashMap” is singular.',
    },
  ]

  return {
    starts,
    listQueries,
    install: () =>
      Promise.all([
        mockApi(page, '/api/interviews/start', async (route) => {
          setup = { ...setup, ...(route.request().postDataJSON() as typeof setup) }
          starts.push(route.request().postDataJSON() as Record<string, unknown>)
          current = 'Question 1: What is a HashMap?'
          messages.push({ sender: 'AI', text: 'Welcome to the interview.', createdAt: '2026-10-10T11:00:00' })
          messages.push({ sender: 'AI', text: current, createdAt: '2026-10-10T11:00:00' })
          await route.fulfill(
            json(201, {
              sessionId: 700,
              ...setup,
              greeting: 'Welcome to the interview.',
              firstQuestion: current,
            }),
          )
        }),
        mockApi(page, '/api/interviews/700/answers', async (route) => {
          const n = answers.length + 1
          if (options.busyOnAnswer === n && !busyServed) {
            busyServed = true
            await route.fulfill(json(503, { status: 503, message: 'The coach is busy right now.' }))
            return
          }
          const { text } = route.request().postDataJSON() as { text: string }
          const wasFollowUp = isFollowUp
          answers.push({
            question: current,
            isFollowUp: wasFollowUp,
            answer: text,
            evaluation: evaluation(n),
          })
          messages.push({ sender: 'USER', text, createdAt: '2026-10-10T11:01:00' })
          if (n === 1) {
            mainAnswered = 1
            isFollowUp = true
            current = 'Follow-up: what happens when two threads write to it?'
          } else {
            if (!wasFollowUp) mainAnswered++
            isFollowUp = false
            current =
              mainAnswered >= setup.questionCount
                ? 'Thank you, that’s all from me.'
                : `Question ${mainAnswered + 1}: next topic?`
          }
          const complete = mainAnswered >= setup.questionCount
          messages.push({ sender: 'AI', text: current, createdAt: '2026-10-10T11:01:05' })
          const practice = setup.mode === 'PRACTICE'
          await route.fulfill(
            json(200, {
              nextQuestion: current,
              isFollowUp: isFollowUp && !complete,
              interviewComplete: complete,
              mainQuestionsAnswered: mainAnswered,
              questionCount: setup.questionCount,
              ...(practice
                ? {
                    evaluation: evaluation(n),
                    corrections: n === 1 ? corrections : [],
                    fillerWords: n === 1 ? ['um'] : [],
                    dailyWordsUsed: [],
                  }
                : {}),
            }),
          )
        }),
        mockApi(page, '/api/interviews/700/end', async (route) => {
          ended = true
          await route.fulfill(json(200, { session: session(), answers, corrections, currentStreak: 7 }))
        }),
        mockApi(page, '/api/interviews/700', (route) => {
          const reveal = ended || setup.mode === 'PRACTICE'
          return route.fulfill(
            json(200, { session: session(), messages, ...(reveal ? { answers, corrections } : {}) }),
          )
        }),
        mockApi(page, '/api/interviews', (route) => {
          const params = new URL(route.request().url()).searchParams
          listQueries.push({ role: params.get('role'), roundType: params.get('roundType') })
          const all = [
            {
              sessionId: 701,
              role: 'Java Backend Developer',
              roundType: 'TECHNICAL',
              difficulty: 'JUNIOR',
              mode: 'PRACTICE',
              ended: true,
              startedAt: '2026-10-09T18:00:00',
              contentScore: 64,
              fluencyScore: 60,
              grammarScore: 55,
              vocabularyScore: 62,
            },
            {
              sessionId: 702,
              role: 'Frontend Developer',
              roundType: 'HR',
              difficulty: 'FRESHER',
              mode: 'MOCK',
              ended: true,
              startedAt: '2026-10-08T10:00:00',
              contentScore: 71,
              fluencyScore: 66,
              grammarScore: 60,
              vocabularyScore: 64,
            },
          ]
          const content = all.filter(
            (i) =>
              (!params.get('role') || i.role === params.get('role')) &&
              (!params.get('roundType') || i.roundType === params.get('roundType')),
          )
          return route.fulfill(
            json(200, {
              content,
              page: 0,
              size: 10,
              totalElements: content.length,
              totalPages: content.length ? 1 : 0,
            }),
          )
        }),
      ]),
  }
}
