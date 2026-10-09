import { expect, test, type Page } from '@playwright/test'
import { DAILY_WORDS_TODAY, SUMMARY_B1 } from './mock-data'
import { json, mockApi, mockLevel, registerViaApi, signInAs } from './support'

/*
 * Daily Words against a stateful fake of the words API (generation and grading are AI calls, so they are
 * mocked). The account is real; it is given level B1 through a mocked /users/me.
 */

type Word = Record<string, unknown> & {
  id: number
  word: string
  status: string
  userSentence: string | null
}

async function setUp(page: Page, request: Parameters<typeof registerViaApi>[0], learnedAtStart = 3) {
  const account = await registerViaApi(request)
  const words: Word[] = DAILY_WORDS_TODAY.words.map((w, i) => ({
    ...w,
    status: i < learnedAtStart ? 'LEARNED' : 'PENDING',
    userSentence: i < learnedAtStart ? w.userSentence : null,
  }))
  await signInAs(page, account.token)
  await page.addInitScript(() => {
    localStorage.setItem('talkstack.inputMode', 'type')
    localStorage.setItem('talkstack.micExplained', '1')
  })
  await mockLevel(page, request, account.token)
  await mockApi(page, '/api/dashboard/summary', (route) => route.fulfill({ json: SUMMARY_B1 }))
  await mockApi(page, '/api/daily-words/today', (route) =>
    route.fulfill({ json: { date: DAILY_WORDS_TODAY.date, words } }),
  )
  await mockApi(page, /\/api\/daily-words\/\d+\/practice$/, async (route) => {
    const id = Number(new URL(route.request().url()).pathname.split('/')[3])
    const { sentence } = route.request().postDataJSON() as { sentence: string }
    const word = words.find((w) => w.id === id)!
    if (/wrong/i.test(sentence)) {
      await route.fulfill(
        json(200, {
          correct: false,
          feedback: `“${word.word}” doesn’t fit here yet.`,
          correctedSentence: `Let’s ${word.word} after the sprint review.`,
          status: 'PENDING',
        }),
      )
      return
    }
    word.status = 'LEARNED'
    word.userSentence = sentence
    await route.fulfill(
      json(200, {
        correct: true,
        feedback: 'Natural and correct.',
        correctedSentence: null,
        status: 'LEARNED',
      }),
    )
  })
  await mockApi(page, '/api/daily-words/history', async (route) => {
    const status = new URL(route.request().url()).searchParams.get('status')
    const content = status ? words.filter((w) => w.status === status) : words
    await route.fulfill({
      json: { content, page: 0, size: 20, totalElements: content.length, totalPages: 1 },
    })
  })
  return words
}

async function practise(page: Page, word: string, sentence: string) {
  await page.getByRole('article', { name: word }).getByRole('button', { name: 'Practise' }).click()
  const dialog = page.getByRole('dialog', { name: word })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('textbox').fill(sentence)
  await dialog.getByRole('button', { name: 'Check my sentence' }).click()
  return dialog
}

test('today’s words: correct practice marks a word learned', async ({ page, request }) => {
  await setUp(page, request)
  await page.goto('/app/daily-words')
  await expect(page.getByRole('heading', { name: 'Today’s words' })).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(5)
  await expect(page.getByRole('progressbar', { name: 'Words learned today' })).toHaveAttribute(
    'aria-valuenow',
    '3',
  )

  const dialog = await practise(page, 'catch up', 'Let us catch up after the sprint review today.')
  await expect(dialog.getByText('Nicely done!')).toBeVisible()
  await expect(dialog.getByText('Natural and correct.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()

  const card = page.getByRole('article', { name: 'catch up' })
  await expect(card.getByText('Learned')).toBeVisible()
  await expect(card.getByText('Let us catch up after the sprint review today.')).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Words learned today' })).toHaveAttribute(
    'aria-valuenow',
    '4',
  )
})

test('a sentence that is not right yet: gentle feedback, then try again', async ({ page, request }) => {
  await setUp(page, request)
  await page.goto('/app/daily-words')
  const dialog = await practise(page, 'take ownership', 'This sentence is wrong on purpose here.')
  await expect(dialog.getByText('Almost there')).toBeVisible()
  await expect(dialog.getByText('Let’s take ownership after the sprint review.')).toBeVisible()
  await dialog.getByRole('button', { name: 'Try again' }).click()
  await expect(dialog.getByRole('textbox')).toHaveValue('This sentence is wrong on purpose here.')
  await dialog.getByRole('textbox').fill('She took ownership of the payment migration.')
  await dialog.getByRole('button', { name: 'Check my sentence' }).click()
  await expect(dialog.getByText('Nicely done!')).toBeVisible()
})

test('learning the last word celebrates', async ({ page, request }) => {
  await setUp(page, request, 4)
  await page.goto('/app/daily-words')
  const dialog = await practise(page, 'take ownership', 'I take ownership of every bug I ship.')
  await expect(dialog.getByText('Nicely done!')).toBeVisible()
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('heading', { name: /All five learned/ })).toBeVisible()
  await expect(page.getByText('All five words learned!')).toBeVisible()
  await expect(page.getByRole('button', { name: /Practise “/ })).toHaveCount(0)
})

test('history: filter by status and search', async ({ page, request }) => {
  await setUp(page, request)
  await page.goto('/app/daily-words?view=all')
  await expect(page.getByText('walk you through', { exact: true })).toBeVisible()
  await expect(page.getByText('catch up', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Learned', exact: true }).click()
  await expect(page.getByText('catch up', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Let me walk you through our release process.')).toBeVisible()
  await page.getByRole('button', { name: 'All', exact: true }).click()
  await page.getByRole('searchbox', { name: /Search words/ }).fill('ownership')
  await expect(page.getByText('take ownership', { exact: true })).toBeVisible()
  await expect(page.getByText('walk you through', { exact: true })).toHaveCount(0)
})

test('without a level (409) the user is sent to the level test with a note', async ({ page, request }) => {
  await setUp(page, request)
  await mockApi(page, '/api/daily-words/today', (route) =>
    route.fulfill(json(409, { status: 409, message: 'Take the level test first' })),
  )
  await page.goto('/app/daily-words')
  await expect(page).toHaveURL(/\/app\/level-test$/)
  await expect(page.getByText('Daily words are picked for your level')).toBeVisible()
})
