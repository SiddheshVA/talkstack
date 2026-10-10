import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import {
  CONVERSATION_TOPICS_B1,
  DAILY_WORDS_HISTORY,
  DAILY_WORDS_TODAY,
  DASHBOARD_MISTAKES,
  DASHBOARD_WEAK_AREAS,
  LEVEL_TEST_ANSWERS,
  LEVEL_TEST_RESULT,
  ME_B1,
  SUMMARY_B1,
  SUMMARY_NEW_B1,
} from './mock-data'
import {
  fakeConversationApi,
  fakeInterviewApi,
  installFakeRecognition as installPhraseRecognition,
  installFakeSpeech,
  SHOWCASE_SCRIPT,
} from './fakes'
import { API, json, mockApi, registerViaApi, signInAs } from './support'

/*
 * Refreshes docs/screenshots: every screen at 1440px and 390px, light and dark (npm run screenshots).
 * Screens that need data use mocked API responses; the level test uses a real account without a level, with
 * the AI grading mocked. The "recording" shot uses a fake SpeechRecognition (no microphone in a test browser).
 */
const OUT = fileURLToPath(new URL('../../docs/screenshots/', import.meta.url))
const SIZES = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const
const THEMES = ['light', 'dark'] as const

interface Shot {
  name: string
  path: string
  fullPage?: boolean
  /** "load" for screens that keep a request open on purpose (networkidle would never come). */
  waitUntil?: 'load' | 'networkidle'
  /** Only these widths (e.g. a phone-only drawer). */
  widths?: number[]
  /** Runs before navigation: mocks, tokens, settings. */
  setup?: (page: Page) => Promise<void>
  /** Runs after navigation: brings the screen into the state to capture. */
  arrange?: (page: Page) => Promise<void>
}

let token = ''
/** The real account behind the level-test shots, as /users/me returns it. */
let shotsUser: Record<string, unknown> = {}

const settings = (values: Record<string, string>) => (page: Page) =>
  page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
  }, values)

/** A B1 user with dashboard data. */
const asB1User =
  (data: { summary: unknown; words: unknown; mistakes: unknown; weakAreas: unknown }) =>
  async (page: Page) => {
    await signInAs(page, 'mock-token')
    await mockApi(page, '/api/users/me', (route) => route.fulfill({ json: ME_B1 }))
    await mockApi(page, '/api/dashboard/summary', (route) => route.fulfill({ json: data.summary }))
    await mockApi(page, '/api/daily-words/today', (route) => route.fulfill({ json: data.words }))
    await mockApi(page, '/api/dashboard/mistakes', (route) => route.fulfill({ json: data.mistakes }))
    await mockApi(page, '/api/dashboard/weak-areas', (route) => route.fulfill({ json: data.weakAreas }))
    await mockApi(page, '/api/conversations/topics', (route) =>
      route.fulfill({ json: CONVERSATION_TOPICS_B1 }),
    )
  }

/** The real test account (no level yet), answering by typing, questions not read aloud. */
const asTestTaker = (inputMode: 'type' | 'voice') => async (page: Page) => {
  await signInAs(page, token)
  await settings({
    'talkstack.inputMode': inputMode,
    'talkstack.readAloud': '0',
    'talkstack.micExplained': '1',
  })(page)
}

async function answerAllQuestions(page: Page) {
  await page.getByRole('button', { name: 'Start the test' }).click()
  for (let i = 0; i < 5; i++) {
    await page.getByRole('textbox', { name: /Your answer to/ }).fill(LEVEL_TEST_ANSWERS[i]!)
    await page.getByRole('button', { name: i < 4 ? 'Next question' : 'Finish the test' }).click()
  }
}

/** A stand-in SpeechRecognition that hears one sentence and keeps listening to the next. */
function installFakeRecognition() {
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
      setTimeout(() => this.onstart?.(), 50)
      setTimeout(() => {
        const results = [result('Hi, I’m Arjun, a backend developer from Pune.', true)]
        this.onresult?.({ resultIndex: 0, results: Object.assign(results, { length: 1 }) })
      }, 250)
      setTimeout(() => {
        const results = [
          result('Hi, I’m Arjun, a backend developer from Pune.', true),
          result('I mostly work with Java and Spring', false),
        ]
        this.onresult?.({ resultIndex: 1, results: Object.assign(results, { length: 2 }) })
      }, 500)
    }
    stop() {
      this.onend?.()
    }
    abort() {
      this.onend?.()
    }
  }
  Object.assign(window, { SpeechRecognition: FakeRecognition, webkitSpeechRecognition: FakeRecognition })
}

/** A B1 user on Daily Words with three of five learned; practice answers `result`. */
const onDailyWords = (result?: 'correct' | 'not-yet' | 'pending-generation') => async (page: Page) => {
  await asB1User({
    summary: SUMMARY_B1,
    words: DAILY_WORDS_TODAY,
    mistakes: DASHBOARD_MISTAKES,
    weakAreas: DASHBOARD_WEAK_AREAS,
  })(page)
  await settings({ 'talkstack.inputMode': 'type', 'talkstack.micExplained': '1' })(page)
  if (result === 'pending-generation') {
    await mockApi(page, '/api/daily-words/today', () => new Promise(() => {}))
  }
  await mockApi(page, /\/api\/daily-words\/\d+\/practice$/, (route) =>
    route.fulfill(
      json(
        200,
        result === 'not-yet'
          ? {
              correct: false,
              feedback: '“Catch up” needs a person or a topic after it here, like “catch up with the team”.',
              correctedSentence: 'I want to catch up with the team after the long weekend.',
              status: 'PENDING',
            }
          : {
              correct: true,
              feedback: 'Natural and correct: “catch up after” is exactly how a teammate would say it.',
              correctedSentence: null,
              status: 'LEARNED',
            },
      ),
    ),
  )
  await mockApi(page, '/api/daily-words/history', (route) =>
    route.fulfill({
      json: {
        content: DAILY_WORDS_HISTORY,
        page: 0,
        size: 20,
        totalElements: DAILY_WORDS_HISTORY.length,
        totalPages: 1,
      },
    }),
  )
}

async function practiseCatchUp(page: Page, sentence: string, expected: string) {
  await page.getByRole('article', { name: 'catch up' }).getByRole('button', { name: 'Practise' }).click()
  const dialog = page.getByRole('dialog', { name: 'catch up' })
  await dialog.getByRole('textbox').fill(sentence)
  await dialog.getByRole('button', { name: 'Check my sentence' }).click()
  await expect(dialog.getByText(expected)).toBeVisible()
  await page.waitForTimeout(700) // the success tick springs in
}

/** A B1 user in a conversation with the showcase script; the coach "speaks" for `speakMs`. */
const inConversation =
  (speakMs: number, recognition?: { final: string; interim?: string }) => async (page: Page) => {
    await asB1User({
      summary: SUMMARY_B1,
      words: {
        ...DAILY_WORDS_TODAY,
        words: DAILY_WORDS_TODAY.words.map((w, i) => (i < 3 ? w : { ...w, status: 'PENDING' })),
      },
      mistakes: DASHBOARD_MISTAKES,
      weakAreas: DASHBOARD_WEAK_AREAS,
    })(page)
    await settings({
      'talkstack.inputMode': 'type',
      'talkstack.micExplained': '1',
      'talkstack.readAloud': '1',
      'talkstack.autoSend': '1',
    })(page)
    await page.addInitScript(installFakeSpeech, speakMs)
    if (recognition) await page.addInitScript(installPhraseRecognition, recognition)
    await fakeConversationApi(page, { script: SHOWCASE_SCRIPT })
  }

/** Starts the conversation and types two turns. */
async function twoTurns(page: Page) {
  await page.getByRole('button', { name: 'Start talking' }).click()
  await expect(page.getByText('Turn 1 of 30')).toBeVisible()
  const say = async (text: string, turnAfter: number) => {
    await page.getByRole('textbox', { name: 'Your message' }).fill(text)
    await page.getByRole('button', { name: 'Send' }).click()
    await expect(page.getByText(`Turn ${turnAfter} of 30`)).toBeVisible()
  }
  await say(
    'Basically we does code review for every pull request, and two people give approve before merge.',
    2,
  )
  await say(
    'I look at the tests first, because if they are weak I can not trust the change. Then we catch up on it.',
    3,
  )
}

/** A B1 user in a PRACTICE interview (3 questions) against the fake interview API. */
const inInterview = (recognition?: { final: string; interim?: string }) => async (page: Page) => {
  await asB1User({
    summary: SUMMARY_B1,
    words: DAILY_WORDS_TODAY,
    mistakes: DASHBOARD_MISTAKES,
    weakAreas: DASHBOARD_WEAK_AREAS,
  })(page)
  await settings({
    'talkstack.inputMode': 'type',
    'talkstack.micExplained': '1',
    'talkstack.interviewSetup': JSON.stringify({
      role: 'Java Backend Developer',
      roundType: 'TECHNICAL',
      difficulty: 'JUNIOR',
      mode: 'PRACTICE',
      questionCount: 3,
    }),
  })(page)
  await page.addInitScript(installFakeSpeech, 300)
  if (recognition) await page.addInitScript(installPhraseRecognition, recognition)
  await fakeInterviewApi(page).install()
}

async function startInterview(page: Page) {
  await page.getByRole('button', { name: 'Start interview' }).click()
  await expect(page.getByText('Question 1 of 3')).toBeVisible()
}

async function answerInterview(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Your answer' }).fill(text)
  await page.getByRole('button', { name: 'Submit answer' }).click()
}

const SHOTS: Shot[] = [
  { name: 'landing', path: '/', fullPage: true },
  { name: 'register', path: '/register' },
  { name: 'login', path: '/login' },
  {
    name: 'dashboard',
    path: '/app',
    fullPage: true,
    setup: asB1User({
      summary: SUMMARY_B1,
      words: DAILY_WORDS_TODAY,
      mistakes: DASHBOARD_MISTAKES,
      weakAreas: DASHBOARD_WEAK_AREAS,
    }),
    arrange: (page) => expect(page.getByText('take ownership')).toBeVisible(),
  },
  {
    name: 'dashboard-new-user',
    path: '/app',
    fullPage: true,
    setup: asB1User({
      summary: SUMMARY_NEW_B1,
      words: {
        ...DAILY_WORDS_TODAY,
        words: DAILY_WORDS_TODAY.words.map((w) => ({
          ...w,
          status: 'PENDING',
          userSentence: null,
          learnedAt: null,
        })),
      },
      mistakes: { ...DASHBOARD_MISTAKES, topRepeated: [] },
      weakAreas: {
        weaknesses: DASHBOARD_WEAK_AREAS.weaknesses.slice(0, 2),
        topMistakeTypes: [],
        mistakeTypesFrom: '2026-09-10',
      },
    }),
    arrange: (page) => expect(page.getByText('Nothing to fix yet')).toBeVisible(),
  },
  {
    name: 'level-test-intro',
    path: '/app/level-test',
    fullPage: true,
    setup: asTestTaker('voice'),
    arrange: (page) => expect(page.getByRole('button', { name: 'Start the test' })).toBeVisible(),
  },
  {
    name: 'level-test-question-recording',
    path: '/app/level-test',
    fullPage: true,
    setup: async (page) => {
      await asTestTaker('voice')(page)
      await page.addInitScript(installFakeRecognition)
    },
    arrange: async (page) => {
      await page.getByRole('button', { name: 'Start the test' }).click()
      await expect(page.getByText('Question 1 of 5')).toBeVisible()
      await page.getByRole('button', { name: 'Start recording' }).click()
      await expect(page.getByText('I mostly work with Java')).toBeVisible()
    },
  },
  {
    name: 'level-test-analysing',
    path: '/app/level-test',
    waitUntil: 'load',
    setup: async (page) => {
      await asTestTaker('type')(page)
      // Hold the grading request open so the waiting screen stays up
      await mockApi(page, /\/api\/level-test\/\d+\/submit$/, () => new Promise(() => {}))
    },
    arrange: async (page) => {
      await answerAllQuestions(page)
      await expect(page.getByRole('heading', { name: 'Analysing your English…' })).toBeVisible()
      await page.waitForTimeout(2600) // second step of the progress text
    },
  },
  {
    name: 'level-test-results',
    path: '/app/level-test',
    fullPage: true,
    setup: async (page) => {
      await asTestTaker('type')(page)
      await mockApi(page, /\/api\/level-test\/\d+\/submit$/, async (route) => {
        await mockApi(page, '/api/users/me', (meRoute) =>
          meRoute.fulfill({ json: { ...shotsUser, currentLevel: 'B1' } }),
        )
        await route.fulfill(json(200, LEVEL_TEST_RESULT))
      })
    },
    arrange: async (page) => {
      await answerAllQuestions(page)
      await expect(page.getByRole('heading', { level: 1, name: /Intermediate/ })).toBeVisible()
      await page.waitForTimeout(2200) // the reveal animation
    },
  },
  {
    name: 'daily-words-today',
    path: '/app/daily-words',
    fullPage: true,
    setup: onDailyWords(),
    arrange: (page) => expect(page.getByRole('article')).toHaveCount(5),
  },
  {
    name: 'daily-words-generating',
    path: '/app/daily-words',
    waitUntil: 'load',
    setup: onDailyWords('pending-generation'),
    arrange: (page) => expect(page.getByText('Picking today’s words for you…')).toBeVisible(),
  },
  {
    name: 'daily-words-practice-correct',
    path: '/app/daily-words',
    setup: onDailyWords('correct'),
    arrange: (page) =>
      practiseCatchUp(page, 'Let’s catch up after the sprint review on Friday.', 'Nicely done!'),
  },
  {
    name: 'daily-words-practice-not-yet',
    path: '/app/daily-words',
    setup: onDailyWords('not-yet'),
    arrange: (page) =>
      practiseCatchUp(page, 'I will catch up the long weekend with my team.', 'Almost there'),
  },
  {
    name: 'daily-words-history',
    path: '/app/daily-words?view=all',
    fullPage: true,
    setup: onDailyWords(),
    arrange: (page) => expect(page.getByText('roll back', { exact: true })).toBeVisible(),
  },
  {
    name: 'conversation-start',
    path: '/app/conversation',
    fullPage: true,
    setup: inConversation(300),
    arrange: (page) => expect(page.getByText('Try to use these today')).toBeVisible(),
  },
  {
    name: 'conversation-ai-speaking',
    path: '/app/conversation',
    setup: inConversation(1_000_000_000),
    arrange: async (page) => {
      await twoTurns(page)
      await expect(page.locator('p', { hasText: 'Coach is speaking' }).first()).toBeVisible()
    },
  },
  {
    name: 'conversation-recording',
    path: '/app/conversation',
    setup: inConversation(300, {
      final: 'Usually I leave a comment and ask a question,',
      interim: 'and if we still disagree we talk on a quick call',
    }),
    arrange: async (page) => {
      await twoTurns(page)
      await expect(page.locator('p', { hasText: 'Your turn' }).first()).toBeVisible()
      await page.getByRole('button', { name: 'Speak instead' }).click()
      await page.getByRole('button', { name: 'Start recording' }).click()
      await expect(page.getByText('and if we still disagree')).toBeVisible()
    },
  },
  {
    name: 'conversation-corrections-drawer',
    path: '/app/conversation',
    widths: [390],
    setup: inConversation(300),
    arrange: async (page) => {
      await twoTurns(page)
      await page.getByRole('button', { name: /Corrections \(\d+\)/ }).click()
      await expect(page.getByRole('dialog', { name: 'Corrections' })).toBeVisible()
    },
  },
  {
    name: 'conversation-summary',
    path: '/app/conversation',
    fullPage: true,
    setup: inConversation(300),
    arrange: async (page) => {
      await twoTurns(page)
      await page.getByRole('button', { name: 'End', exact: true }).click()
      await page.getByRole('button', { name: 'End conversation' }).click()
      await expect(page.getByText('Conversation finished')).toBeVisible()
      await page.waitForTimeout(800) // the streak chip springs in
    },
  },
  {
    name: 'interview-setup',
    path: '/app/interview',
    fullPage: true,
    setup: inInterview(),
    arrange: (page) =>
      expect(page.getByRole('region', { name: 'Past interviews' }).getByRole('link').first()).toBeVisible(),
  },
  {
    name: 'interview-question-recording',
    path: '/app/interview',
    setup: inInterview({
      final: 'A HashMap keeps key-value pairs in buckets by the hash of the key,',
      interim: 'so a lookup is usually constant time',
    }),
    arrange: async (page) => {
      await startInterview(page)
      await page.getByRole('button', { name: 'Speak instead' }).click()
      await page.getByRole('button', { name: 'Start recording' }).click()
      await expect(page.getByText('so a lookup is usually')).toBeVisible()
    },
  },
  {
    name: 'interview-feedback',
    path: '/app/interview',
    fullPage: true,
    setup: inInterview(),
    arrange: async (page) => {
      await startInterview(page)
      await answerInterview(page, 'HashMap are a key value store, um, it is fast for lookups.')
      await expect(page.getByRole('heading', { name: 'Feedback on your answer' })).toBeVisible()
      await page.getByRole('button', { name: 'Stronger answer' }).click()
    },
  },
  {
    name: 'interview-results',
    path: '/app/interview',
    fullPage: true,
    setup: inInterview(),
    arrange: async (page) => {
      await startInterview(page)
      await answerInterview(page, 'HashMap are a key value store, um, it is fast for lookups.')
      await page.getByRole('button', { name: 'Answer the follow-up' }).click()
      await answerInterview(page, 'Two threads can corrupt it, so I would use a ConcurrentHashMap.')
      await page.getByRole('button', { name: 'Next question' }).click()
      await answerInterview(page, 'Constructor injection, because the dependencies can be final.')
      await page.getByRole('button', { name: 'Next question' }).click()
      await answerInterview(page, 'I return 404 for a missing resource and 400 for a bad request.')
      await expect(page.getByText('Interview complete')).toBeVisible()
      await page.waitForTimeout(800) // the streak chip springs in
    },
  },
  { name: 'voice-orb', path: '/dev/orb', fullPage: true },
]

/** Lets in-view animations run, then returns to the top; pins the mobile nav to the page bottom. */
async function prepareFullPage(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < height; y += 500) {
    await page.evaluate((top) => window.scrollTo(0, top), y)
    await page.waitForTimeout(100)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.addStyleTag({
    content:
      'nav[aria-label="Main"].fixed{position:absolute!important} #root>div{position:relative} aside.sticky{height:auto!important;align-self:stretch}',
  })
}

test.beforeAll(async ({ request }) => {
  token = (await registerViaApi(request, 'Arjun Mehta', 'shots')).token
  shotsUser = (await (
    await request.get(`${API}/api/users/me`, { headers: { Authorization: `Bearer ${token}` } })
  ).json()) as Record<string, unknown>
})

const only = process.env.SHOTS // e.g. SHOTS=dashboard,register
for (const theme of THEMES) {
  for (const size of SIZES) {
    test.describe(`${size.width}px ${theme}`, () => {
      test.use({ viewport: size, colorScheme: theme })
      for (const shot of SHOTS) {
        if (only && !only.split(',').includes(shot.name)) continue
        if (shot.widths && !shot.widths.includes(size.width)) continue
        test(shot.name, async ({ page }) => {
          await shot.setup?.(page)
          await page.goto(shot.path, { waitUntil: shot.waitUntil ?? 'networkidle' })
          await shot.arrange?.(page)
          if (shot.fullPage) await prepareFullPage(page)
          await page.waitForTimeout(900) // entrance animations
          await page.screenshot({
            path: `${OUT}${shot.name}-${size.width}-${theme}.png`,
            fullPage: shot.fullPage ?? false,
          })
        })
      }
    })
  }
}
