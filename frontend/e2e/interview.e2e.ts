import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { fakeInterviewApi, installFakeSpeech, type FakeInterviewOptions } from './fakes'
import { SUMMARY_B1 } from './mock-data'
import { mockApi, mockLevel, registerViaApi, signInAs } from './support'

/*
 * Interviews against a stateful fake of the interview API (every answer is an AI call) and fake browser speech.
 * Answers are typed; the interviewer's voice "speaks" for 300 ms.
 */

async function setUp(page: Page, request: APIRequestContext, options: FakeInterviewOptions = {}) {
  const account = await registerViaApi(request)
  await signInAs(page, account.token)
  await page.addInitScript(installFakeSpeech, 300)
  await page.addInitScript(() => {
    localStorage.setItem('talkstack.inputMode', 'type')
    localStorage.setItem('talkstack.micExplained', '1')
    localStorage.removeItem('talkstack.interviewSetup')
  })
  await mockLevel(page, request, account.token)
  await mockApi(page, '/api/dashboard/summary', (route) => route.fulfill({ json: SUMMARY_B1 }))
  const fake = fakeInterviewApi(page, options)
  await fake.install()
  return fake
}

async function chooseAndStart(
  page: Page,
  choices: { role?: string; round?: string; mode?: string; count?: string } = {},
) {
  await page.goto('/app/interview')
  await expect(page.getByRole('heading', { name: 'Interview practice' })).toBeVisible()
  if (choices.role) await page.getByRole('radio', { name: new RegExp(choices.role) }).click()
  if (choices.round)
    await page
      .getByRole('radiogroup', { name: 'Round' })
      .getByRole('radio', { name: new RegExp(`^${choices.round}`) })
      .click()
  if (choices.count)
    await page
      .getByRole('radiogroup', { name: 'Number of questions' })
      .getByRole('radio', { name: choices.count, exact: true })
      .click()
  if (choices.mode)
    await page
      .getByRole('radiogroup', { name: 'Mode' })
      .getByRole('radio', { name: new RegExp(`^${choices.mode}`) })
      .click()
  await page.getByRole('button', { name: 'Start interview' }).click()
  await expect(page.getByText('Question 1: What is a HashMap?').first()).toBeVisible()
}

async function answer(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Your answer' }).fill(text)
  await page.getByRole('button', { name: 'Submit answer' }).click()
}

const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)

test('practice round: feedback after each answer, a follow-up, then results', async ({ page, request }) => {
  await setUp(page, request)
  await chooseAndStart(page, { role: 'Frontend Developer', round: 'Technical', count: '3', mode: 'Practice' })
  await expect(page.getByText('Question 1 of 3')).toBeVisible()
  await expect.poll(() => spoken(page)).toContain('Welcome to the interview. Question 1: What is a HashMap?')

  // Answer 1: feedback card with score, notes, corrections and a stronger answer to hear
  await answer(page, 'HashMap are a key value store, um, it is fast.')
  await expect(page.getByRole('heading', { name: 'Feedback on your answer' })).toBeVisible()
  await expect(page.getByText('4/10 content score')).toBeVisible()
  await expect(page.getByText('You named the idea but not how it works.')).toBeVisible()
  await expect(page.getByText('Better: HashMap is')).toBeVisible()
  await page.getByRole('button', { name: 'Stronger answer' }).click()
  await page.getByRole('button', { name: 'Hear it' }).click()
  await expect
    .poll(() => spoken(page))
    .toContain('Stronger answer 1: start with the definition, then give an example from your project.')

  // The follow-up belongs to question 1
  await page.getByRole('button', { name: 'Answer the follow-up' }).click()
  await expect(page.getByText('Follow-up: what happens when two threads write to it?').first()).toBeVisible()
  await expect(page.getByText('Question 1 of 3')).toBeVisible()
  await expect(page.locator('main').getByText('Follow-up', { exact: true }).first()).toBeVisible()

  await answer(page, 'Two threads can corrupt the map, so use a ConcurrentHashMap.')
  await page.getByRole('button', { name: 'Next question' }).click()
  await expect(page.getByText('Question 2 of 3')).toBeVisible()
  await answer(page, 'Second main answer with an example.')
  await page.getByRole('button', { name: 'Next question' }).click()
  await expect(page.getByText('Question 3 of 3')).toBeVisible()

  // The last answer: closing remark, then straight to scoring and results
  await answer(page, 'Third main answer.')
  await expect(page.getByText('Interview complete')).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Overall content score' })).toHaveAttribute(
    'aria-valuenow',
    '64',
  )
  await expect(page.getByText(/6\s*→\s*7\s*days/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Question by question' })).toBeVisible()
  await expect(page.getByText('Lead with a one-line answer')).toBeVisible()

  // The setup is remembered
  await page.getByRole('button', { name: 'Try another round' }).click()
  await expect(page.getByRole('radio', { name: /Frontend Developer/ })).toHaveAttribute(
    'aria-checked',
    'true',
  )
})

test('mock round: no feedback until the results', async ({ page, request }) => {
  await setUp(page, request)
  await chooseAndStart(page, { mode: 'Mock', count: '3' })
  await answer(page, 'HashMap are a key value store.')
  await expect(page.getByText('Follow-up: what happens when two threads write to it?').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Feedback on your answer' })).toHaveCount(0)
  await answer(page, 'Use a ConcurrentHashMap.')
  await answer(page, 'Second answer.')
  await expect(page.getByRole('heading', { name: 'Feedback on your answer' })).toHaveCount(0)
  await answer(page, 'Third answer.')
  await expect(page.getByText('Interview complete')).toBeVisible()
  // Everything is revealed in the review
  await expect(page.getByText('You named the idea but not how it works.')).toBeVisible()
  await expect(page.getByText('Mock', { exact: false }).first()).toBeVisible()
})

test('project round sends the project description', async ({ page, request }) => {
  const fake = await setUp(page, request)
  await page.goto('/app/interview')
  await page
    .getByRole('radiogroup', { name: 'Round' })
    .getByRole('radio', { name: /^Project/ })
    .click()
  await page
    .getByLabel(/Your project, in a few sentences/)
    .fill('A canteen ordering app; I built the Spring Boot API.')
  await page.getByRole('button', { name: 'Start interview' }).click()
  await expect(page.getByText('Question 1: What is a HashMap?').first()).toBeVisible()
  expect(fake.starts[0]).toMatchObject({
    roundType: 'PROJECT',
    projectContext: 'A canteen ordering app; I built the Spring Boot API.',
  })
})

test('a busy AI (503) keeps the answer for another try', async ({ page, request }) => {
  await setUp(page, request, { busyOnAnswer: 1 })
  await chooseAndStart(page)
  await answer(page, 'My careful first answer.')
  await expect(page.getByRole('alert')).toContainText('Your answer is still here')
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toHaveValue('My careful first answer.')
  await page.getByRole('button', { name: 'Submit answer' }).click()
  await expect(page.getByRole('heading', { name: 'Feedback on your answer' })).toBeVisible()
})

test('a refresh restores the interview', async ({ page, request }) => {
  await setUp(page, request)
  await chooseAndStart(page, { mode: 'Mock' })
  await answer(page, 'HashMap are a key value store.')
  await expect(page.getByText('Follow-up: what happens when two threads write to it?').first()).toBeVisible()
  await page.reload()
  await expect(page.getByText('Follow-up: what happens when two threads write to it?').first()).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toBeVisible()
})

test('history: filter by role and round, open a review', async ({ page, request }) => {
  const fake = await setUp(page, request)
  await page.goto('/app/interview')
  const history = page.getByRole('region', { name: 'Past interviews' })
  await expect(history.getByRole('link', { name: /Java Backend Developer/ })).toBeVisible()
  await expect(history.getByRole('link', { name: /Frontend Developer/ })).toBeVisible()
  await page.locator('#filter-role').selectOption('Frontend Developer')
  await expect(history.getByRole('link', { name: /Java Backend Developer/ })).toHaveCount(0)
  await page.locator('#filter-round').selectOption('TECHNICAL')
  await expect(history.getByText('No interviews match these filters yet.')).toBeVisible()
  expect(fake.listQueries.at(-1)).toEqual({ role: 'Frontend Developer', roundType: 'TECHNICAL' })

  // Opening a past interview shows its full review, read-only
  await mockApi(page, '/api/interviews/702', (route) =>
    route.fulfill({
      json: {
        session: {
          sessionId: 702,
          role: 'Frontend Developer',
          roundType: 'HR',
          difficulty: 'FRESHER',
          mode: 'MOCK',
          questionCount: 3,
          mainQuestionsAnswered: 3,
          ended: true,
          startedAt: '2026-10-08T10:00:00',
          endedAt: '2026-10-08T10:12:00',
          durationSeconds: 720,
          contentScore: 71,
          fluencyScore: 66,
          grammarScore: 60,
          vocabularyScore: 64,
          summary: 'Warm and clear answers.',
          strengths: ['Warm tone'],
          weaknesses: ['Specific results'],
          improvementTips: ['Quantify your impact'],
          fillerWordCount: 1,
          wordsPerMinute: null,
        },
        messages: [],
        answers: [
          {
            question: 'Tell me about a time you disagreed with a teammate.',
            isFollowUp: false,
            answer: 'We compared both options and chose the simpler one.',
            evaluation: {
              contentScore: 7,
              contentFeedback: 'Good STAR structure.',
              communicationFeedback: 'Calm.',
              improvedAnswer: 'In my final-year project...',
            },
          },
        ],
        corrections: [],
      },
    }),
  )
  await page.locator('#filter-round').selectOption('')
  await history.getByRole('link', { name: /Frontend Developer/ }).click()
  await expect(page).toHaveURL(/\/app\/interview\/702$/)
  await expect(page.getByText('Tell me about a time you disagreed with a teammate.')).toBeVisible()
  await expect(page.getByText('Good STAR structure.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try another round' })).toHaveCount(0)
})
