import { expect, test } from '@playwright/test'
import { fieldError, json, mockApi, PASSWORD, registerViaApi, signInAs, uniqueEmail } from './support'

test.describe('landing', () => {
  test('renders and Start free opens register', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('confidently')
    await page.getByRole('link', { name: 'Start free' }).first().click()
    await expect(page).toHaveURL(/\/register$/)
  })

  test('a stale token is dropped quietly (no redirect, no message)', async ({ page }) => {
    await signInAs(page, 'expired.invalid.token')
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('talkstack.token'))).toBeNull()
    await expect(page).toHaveURL(/\/$/)
  })
})

test.describe('register', () => {
  test('inline validation focuses the first invalid field', async ({ page }) => {
    await page.goto('/register')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByText('Enter your name')).toBeVisible()
    await expect(page.getByText('Choose a password')).toBeVisible()
    await expect(page.getByLabel('Name')).toBeFocused()
  })

  test('server fieldErrors land on their field and survive blur', async ({ page }) => {
    await mockApi(page, '/api/auth/register', (route) =>
      route.fulfill(
        json(400, {
          status: 400,
          message: 'Validation failed',
          fieldErrors: { email: 'Email must be valid' },
        }),
      ),
    )
    await page.goto('/register')
    await page.getByLabel('Name').fill('E2E Tester')
    await page.getByLabel('Email').fill(uniqueEmail())
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect.poll(() => fieldError(page, 'Email')).toContain('Email must be valid')
    // Blurring the field must not wipe the server message (the layout would jump under the next click)
    await page.getByLabel('Name').click()
    await expect.poll(() => fieldError(page, 'Email')).toContain('Email must be valid')
  })

  test('new account goes to the level test; practice pages are locked', async ({ page }) => {
    await page.goto('/register')
    await page.getByLabel('Name').fill('E2E Tester')
    await page.getByLabel('Email').fill(uniqueEmail())
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page).toHaveURL(/\/app\/level-test$/)
    await expect(page.getByText('E2E Tester').first()).toBeVisible()
    await page.goto('/app/conversation')
    await expect(page).toHaveURL(/\/app\/level-test$/)
    await page.goto('/login')
    await expect(page).toHaveURL(/\/app/)
  })

  test('a taken email (409) shows on the email field, then the login link works', async ({
    page,
    request,
  }) => {
    const account = await registerViaApi(request)
    await page.goto('/register')
    await page.getByLabel('Name').fill('Dup')
    await page.getByLabel('Email').fill(account.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect.poll(() => fieldError(page, 'Email')).toContain('already exists')
    await page.getByRole('link', { name: 'Log in' }).last().click()
    await expect(page).toHaveURL(/\/login$/)
  })
})

test.describe('login and session', () => {
  test('wrong password shows a form error and stays on login', async ({ page, request }) => {
    const account = await registerViaApi(request)
    await page.goto('/login')
    await page.getByLabel('Email').fill(account.email)
    await page.getByLabel('Password', { exact: true }).fill('WrongPass99')
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Invalid email or password' })).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)
  })

  test('logout clears the token; /app then needs a login', async ({ page, request }) => {
    const account = await registerViaApi(request)
    await signInAs(page, account.token)
    await page.goto('/app/level-test')
    await page
      .getByRole('button', { name: /Account menu/ })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Log out' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByText('Your session expired')).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('talkstack.token'))).toBeNull()
  })

  test('expired token on reload: gentle note, then back to the same page', async ({ page, request }) => {
    const account = await registerViaApi(request)
    await signInAs(page, 'expired.invalid.token')
    await page.goto('/app/level-test?from=e2e')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('status').filter({ hasText: 'Your session expired' })).toBeVisible()
    await page.getByLabel('Email').fill(account.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page).toHaveURL(/\/app\/level-test\?from=e2e$/)
  })

  test('a 401 while using the app signs out with the note', async ({ page, request }) => {
    const account = await registerViaApi(request)
    await mockApi(page, '/api/dashboard/summary', (route) =>
      route.fulfill(json(401, { status: 401, message: 'Authentication required' })),
    )
    await page.goto('/login')
    await page.getByLabel('Email').fill(account.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: 'Log in' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Your session expired' })).toBeVisible()
    await expect(page).toHaveURL(/\/login$/)
    expect(await page.evaluate(() => localStorage.getItem('talkstack.token'))).toBeNull()
  })
})

test('unknown pages show the 404 page', async ({ page }) => {
  await page.goto('/no/such/page')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('couldn’t find')
})
