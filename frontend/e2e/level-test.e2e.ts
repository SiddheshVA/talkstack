import { expect, test, type Page } from '@playwright/test'
import { LEVEL_TEST_ANSWERS, LEVEL_TEST_RESULT, SUMMARY_B1 } from './mock-data'
import { API, json, mockApi, registerViaApi, signInAs } from './support'

/*
 * The level test against the real backend (start, history) with the AI grading call mocked, so no AI quota
 * is used. Questions are answered by typing; questions are not read aloud.
 */

async function typeAnswer(page: Page, text: string) {
  await page.getByRole('textbox', { name: /Your answer to/ }).fill(text)
}

async function openTest(page: Page, token: string) {
  await signInAs(page, token)
  await page.addInitScript(() => {
    localStorage.setItem('talkstack.inputMode', 'type')
    localStorage.setItem('talkstack.readAloud', '0')
  })
  await page.goto('/app/level-test')
  await expect(page.getByRole('heading', { name: 'Let’s find your starting level' })).toBeVisible()
  await page.getByRole('button', { name: 'Start the test' }).click()
  await expect(page.getByText('Question 1 of 5')).toBeVisible()
}

/** After grading, the real backend still has no level for this account: answer as the graded user. */
async function actAsGraded(page: Page, user: Record<string, unknown>) {
  await mockApi(page, '/api/users/me', (route) => route.fulfill({ json: { ...user, currentLevel: 'B1' } }))
  await mockApi(page, '/api/dashboard/summary', (route) => route.fulfill({ json: SUMMARY_B1 }))
}

test('take the test: answers kept, refresh restores, 503 retried, results unlock the app', async ({
  page,
  request,
}) => {
  const account = await registerViaApi(request)
  const user = (await (
    await request.get(`${API}/api/users/me`, { headers: { Authorization: `Bearer ${account.token}` } })
  ).json()) as Record<string, unknown>
  await openTest(page, account.token)

  // Too short: Next stays disabled with a friendly hint
  await typeAnswer(page, 'I am Arjun.')
  await expect(page.getByRole('button', { name: 'Next question' })).toBeDisabled()
  await expect(page.getByText('A little more, please')).toBeVisible()

  await typeAnswer(page, LEVEL_TEST_ANSWERS[0]!)
  await page.getByRole('button', { name: 'Next question' }).click()
  await expect(page.getByText('Question 2 of 5')).toBeVisible()
  await typeAnswer(page, LEVEL_TEST_ANSWERS[1]!)

  // Back keeps the first answer
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('textbox', { name: /Your answer to/ })).toHaveValue(LEVEL_TEST_ANSWERS[0]!)
  await page.getByRole('button', { name: 'Next question' }).click()

  // A refresh restores the question and the answers
  await page.reload()
  await expect(page.getByText('Question 2 of 5')).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Your answer to/ })).toHaveValue(LEVEL_TEST_ANSWERS[1]!)

  // Leaving asks first
  await page
    .getByRole('navigation', { name: 'Main' })
    .first()
    .getByRole('link', { name: /Dashboard/ })
    .click()
  await expect(page.getByRole('dialog', { name: 'Leave the level test?' })).toBeVisible()
  await page.getByRole('button', { name: 'Keep going' }).click()
  await expect(page.getByText('Question 2 of 5')).toBeVisible()

  // The AI is busy once, then grades (mocked before the last answer is sent)
  let calls = 0
  let sentAnswers: unknown = null
  await mockApi(page, /\/api\/level-test\/\d+\/submit$/, async (route) => {
    calls++
    sentAnswers = route.request().postDataJSON()
    if (calls === 1) {
      await route.fulfill(json(503, { status: 503, message: 'The AI service is temporarily unavailable.' }))
      return
    }
    await actAsGraded(page, user)
    await route.fulfill(json(200, LEVEL_TEST_RESULT))
  })

  for (let i = 1; i < 5; i++) {
    await typeAnswer(page, LEVEL_TEST_ANSWERS[i]!)
    await page.getByRole('button', { name: i < 4 ? 'Next question' : 'Finish the test' }).click()
  }

  await expect(page.getByRole('heading', { name: 'The coach is busy right now' })).toBeVisible()
  await expect(page.getByText('Your answers are saved.')).toBeVisible()
  await page.getByRole('button', { name: 'Try again' }).click()

  await expect(page.getByRole('heading', { level: 1, name: /Intermediate/ })).toBeVisible()
  expect((sentAnswers as { answers: { questionIndex: number; answer: string }[] }).answers).toHaveLength(5)
  await expect(page.getByText('I have been working here for two years')).toBeVisible()
  await expect(page.getByText(LEVEL_TEST_RESULT.summary)).toBeVisible()

  // The level shows in the shell and the dashboard is no longer locked
  await page.getByRole('link', { name: 'Go to dashboard' }).click()
  await expect(page).toHaveURL(/\/app$/)
  await expect(page.getByText('Good', { exact: false }).first()).toBeVisible()
})

test('a test that was already graded (409) shows the saved result', async ({ page, request }) => {
  const account = await registerViaApi(request)
  await page.addInitScript(() => localStorage.setItem('talkstack.inputMode', 'type'))
  await mockApi(page, /\/api\/level-test\/\d+\/submit$/, (route) =>
    route.fulfill(json(409, { status: 409, message: 'This level test has already been submitted' })),
  )
  await openTest(page, account.token)
  await mockApi(page, '/api/level-test/history', (route) =>
    route.fulfill({
      json: [
        {
          id: 1,
          level: 'B2',
          type: 'INITIAL',
          fluencyScore: 66,
          grammarScore: 62,
          vocabularyScore: 64,
          pronunciationScore: null,
          strengths: ['Clear answers'],
          weaknesses: ['Articles'],
          summary: 'Confident and clear.',
          assessedAt: '2026-10-09T10:00:00',
        },
      ],
    }),
  )
  for (let i = 0; i < 5; i++) {
    await typeAnswer(page, LEVEL_TEST_ANSWERS[i]!)
    await page.getByRole('button', { name: i < 4 ? 'Next question' : 'Finish the test' }).click()
  }
  await expect(page.getByRole('heading', { level: 1, name: /Upper intermediate/ })).toBeVisible()
  await expect(page.getByText('This test was already graded')).toBeVisible()
})
