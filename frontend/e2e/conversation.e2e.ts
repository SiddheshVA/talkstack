import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { DAILY_WORDS_TODAY, SUMMARY_B1 } from './mock-data'
import {
  fakeConversationApi,
  installFakeRecognition,
  installFakeSpeech,
  OPENING,
  type FakeConversationOptions,
} from './fakes'
import { mockApi, mockLevel, registerViaApi, signInAs } from './support'

/*
 * Conversation against a stateful fake of the conversation API (every turn is an AI call) and fake browser
 * speech: speechSynthesis "speaks" for 300 ms and records what it said; SpeechRecognition hears a fixed phrase.
 */

async function setUp(page: Page, request: APIRequestContext, options: FakeConversationOptions = {}) {
  const account = await registerViaApi(request)
  await signInAs(page, account.token)
  await page.addInitScript(installFakeSpeech, 300)
  await page.addInitScript(() => {
    localStorage.setItem('talkstack.inputMode', 'type')
    localStorage.setItem('talkstack.micExplained', '1')
  })
  await mockLevel(page, request, account.token)
  await mockApi(page, '/api/dashboard/summary', (route) => route.fulfill({ json: SUMMARY_B1 }))
  await mockApi(page, '/api/daily-words/today', (route) =>
    route.fulfill({
      json: {
        ...DAILY_WORDS_TODAY,
        words: DAILY_WORDS_TODAY.words.map((w) => ({ ...w, status: 'PENDING' })),
      },
    }),
  )
  await fakeConversationApi(page, options)
}

async function typeTurn(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Your message' }).fill(text)
  await page.getByRole('button', { name: 'Send' }).click()
}

test('a full conversation: spoken replies, corrections, daily word, 503 retry, summary', async ({
  page,
  request,
}) => {
  await setUp(page, request, { busyOnTurn: 2 })
  await page.goto('/app/conversation')
  await expect(page.getByRole('heading', { name: 'Let’s talk' })).toBeVisible()
  await expect(page.getByText('Try to use these today')).toBeVisible()
  await page.getByRole('button', { name: 'Start talking' }).click()

  await expect(page.getByText(OPENING)).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken))
    .toContain(OPENING)
  await expect(page.getByText('Turn 1 of 30')).toBeVisible()

  // Turn 1: a correction, a filler word and today's word
  await typeTurn(page, 'Um, we does code reviews and we catch up after.')
  await expect(page.getByText('Reply 1: tell me more about that.')).toBeVisible()
  const panel = page.getByRole('complementary', { name: 'Corrections' })
  // The screen-reader prefix "Better:" is part of the text
  await expect(panel).toContainText('Better: we do')
  await expect(panel.getByText('Used today’s word: catch up')).toBeVisible()
  await expect(panel.getByText(/Filler words: “um”/)).toBeVisible()
  // The corrected phrase in the transcript is linked to its correction
  await page.getByRole('button', { name: '“we does”: see the correction' }).click()
  await expect(panel.locator('li.ring-3')).toContainText('we do')
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken))
    .toContain('Reply 1: tell me more about that.')

  // Turn 2: the AI is busy once; the message comes back and can be sent again
  await typeTurn(page, 'We review every pull request before merging.')
  await expect(page.getByRole('alert')).toContainText('Your message is back in the box')
  await expect(page.getByRole('textbox', { name: 'Your message' })).toHaveValue(
    'We review every pull request before merging.',
  )
  await page.getByRole('button', { name: 'Send again' }).click()
  await expect(page.getByText('Reply 2: tell me more about that.')).toBeVisible()

  // Turn 3
  await typeTurn(page, 'Small pull requests are easier to review.')
  await expect(page.getByText('Reply 3: tell me more about that.')).toBeVisible()
  await expect(page.getByText('Turn 4 of 30')).toBeVisible()

  // End -> summary
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await page.getByRole('button', { name: 'End conversation' }).click()
  await expect(page.getByRole('heading', { name: 'Code reviews: what makes them useful' })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Fluency score' })).toHaveAttribute(
    'aria-valuenow',
    '62',
  )
  await expect(page.getByText(/6\s*→\s*7\s*days/)).toBeVisible()
  await expect(page.getByText('You keep the conversation going well', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Today’s words you used' })).toBeVisible()
  await page.getByRole('button', { name: 'Practise again' }).click()
  await expect(page.getByRole('heading', { name: 'Let’s talk' })).toBeVisible()
})

test('a refresh restores the open conversation', async ({ page, request }) => {
  await setUp(page, request)
  await page.goto('/app/conversation')
  await page.getByRole('button', { name: 'Start talking' }).click()
  await typeTurn(page, 'Honestly we does code reviews every day.')
  await expect(page.getByText('Reply 1: tell me more about that.')).toBeVisible()

  await page.reload()
  await expect(page.getByText('Honestly we does code reviews every day.', { exact: false })).toBeVisible()
  await expect(page.getByText('Turn 2 of 30')).toBeVisible()
  await expect(page.getByRole('button', { name: '“we does”: see the correction' })).toBeVisible()
})

test('a conversation closed by the server returns to the start', async ({ page, request }) => {
  await setUp(page, request, { endedByServer: true })
  await page.goto('/app/conversation')
  await page.getByRole('button', { name: 'Start talking' }).click()
  await typeTurn(page, 'Is anyone still there?')
  await expect(page.getByText('That conversation was closed')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Let’s talk' })).toBeVisible()
})

test('leaving mid-conversation asks first', async ({ page, request }) => {
  await setUp(page, request)
  await page.goto('/app/conversation')
  await page.getByRole('button', { name: 'Start talking' }).click()
  await expect(page.getByText(OPENING)).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Main' })
    .first()
    .getByRole('link', { name: /Dashboard/ })
    .click()
  await expect(page.getByRole('dialog', { name: 'Leave this conversation?' })).toBeVisible()
  await page.getByRole('button', { name: 'Keep talking' }).click()
  await expect(page.getByText(OPENING)).toBeVisible()
})

test('history: a past conversation opens read-only with its corrections', async ({ page, request }) => {
  await setUp(page, request)
  await page.goto('/app/conversation')
  await page.getByRole('button', { name: 'Start talking' }).click()
  await typeTurn(page, 'We does pair programming on Fridays.')
  await expect(page.getByText('Reply 1: tell me more about that.')).toBeVisible()
  await page.getByRole('button', { name: 'End', exact: true }).click()
  await page.getByRole('button', { name: 'End conversation' }).click()
  await page.getByRole('button', { name: 'Practise again' }).click()

  await page.getByRole('link', { name: /Code reviews: what makes them useful/ }).click()
  await expect(page).toHaveURL(/\/app\/conversation\/900$/)
  await expect(page.getByText('We does pair programming on Fridays.', { exact: false })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Corrections' })).toContainText('Better: we do')
  await expect(page.getByRole('textbox')).toHaveCount(0)
})

test('voice: Space to talk stops the coach, and the message is sent when recording stops', async ({
  page,
  request,
}) => {
  await setUp(page, request)
  await page.addInitScript(installFakeRecognition, { final: 'We does code reviews every morning.' })
  await page.addInitScript(() => localStorage.setItem('talkstack.inputMode', 'voice'))
  let sent: { text: string; speakingSeconds?: number } | null = null
  page.on('request', (r) => {
    if (r.url().endsWith('/api/conversations/900/messages')) sent = r.postDataJSON() as typeof sent
  })
  await page.goto('/app/conversation')
  await page.getByRole('button', { name: 'Start talking' }).click()
  await expect(page.getByText(OPENING)).toBeVisible()

  // Talking while the coach speaks: the coach stops first (the mic never listens over the voice)
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: 'Stop recording' })).toBeVisible()
  await expect(page.getByText('Listening…', { exact: true })).toBeVisible()
  await expect(page.getByText('We does code reviews every morning.')).toBeVisible()

  await page.getByRole('button', { name: 'Stop recording' }).click()
  await expect(page.getByText('Reply 1: tell me more about that.')).toBeVisible()
  expect(sent).toMatchObject({ text: 'We does code reviews every morning.' })
  expect(sent!.speakingSeconds).toBeGreaterThanOrEqual(1)
})
