import type { APIRequestContext, Page, Route } from '@playwright/test'

/** The backend the tests talk to directly (registering accounts); see E2E_API_URL in playwright.config.ts. */
export const API = process.env.E2E_API_URL ?? 'http://localhost:8080'
export const PASSWORD = 'Password123'

/** A unique throwaway address; the prefix must be one TestAccountCleanup removes (e2e., shots.). */
export function uniqueEmail(prefix: 'e2e' | 'shots' = 'e2e') {
  return `${prefix}.${Date.now()}${Math.floor(Math.random() * 1000)}@example.com`
}

export interface TestAccount {
  name: string
  email: string
  token: string
}

/** Registers straight through the API (faster than the form when the form is not under test). */
export async function registerViaApi(
  request: APIRequestContext,
  name = 'E2E Tester',
  prefix: 'e2e' | 'shots' = 'e2e',
): Promise<TestAccount> {
  const email = uniqueEmail(prefix)
  const response = await request.post(`${API}/api/auth/register`, {
    data: { name, email, password: PASSWORD },
  })
  if (!response.ok()) throw new Error(`register failed: ${response.status()}`)
  const body = (await response.json()) as { token: string }
  return { name, email, token: body.token }
}

/** Starts the page signed in (token in localStorage before any script runs). */
export async function signInAs(page: Page, token: string) {
  await page.addInitScript((value) => localStorage.setItem('talkstack.token', value), token)
}

/**
 * Answers every request to `pathname` (any method) with `handler` until `off()` is called. Not a one-shot
 * mock on purpose: React StrictMode in dev fires effects twice, so the first request is often aborted.
 */
export async function mockApi(
  page: Page,
  pathname: string | RegExp,
  handler: (route: Route) => Promise<void> | void,
) {
  let active = true
  const matches = (url: URL) =>
    typeof pathname === 'string' ? url.pathname === pathname : pathname.test(url.pathname)
  await page.route('**/api/**', (route) =>
    active && matches(new URL(route.request().url())) ? handler(route) : route.fallback(),
  )
  return { off: () => (active = false) }
}

export const json = (status: number, body: unknown) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
})

/** The error text linked to an input through aria-describedby. */
export async function fieldError(page: Page, label: string) {
  const ids = await page.getByLabel(label, { exact: true }).getAttribute('aria-describedby')
  if (!ids) return ''
  return (await page.locator(`[id="${ids.split(' ')[0]}"]`).textContent()) ?? ''
}

/**
 * Serves /users/me as the real account but with `level` (for accounts whose level the AI would set).
 * The user is fetched once up front: proxying each request with route.fetch() breaks when StrictMode
 * aborts the first request in dev.
 */
export async function mockLevel(page: Page, request: APIRequestContext, token: string, level = 'B1') {
  const response = await request.get(`${API}/api/users/me`, { headers: { Authorization: `Bearer ${token}` } })
  const user = (await response.json()) as Record<string, unknown>
  return mockApi(page, '/api/users/me', (route) => route.fulfill({ json: { ...user, currentLevel: level } }))
}
