import { fileURLToPath } from 'node:url'
import { test, type Page } from '@playwright/test'
import { ME_B1, SUMMARY_B1 } from './mock-data'
import { mockApi, registerViaApi, signInAs } from './support'

/*
 * Refreshes docs/screenshots: every screen at 1440px and 390px, light and dark (npm run screenshots).
 * Screens that need data use mocked API responses; the level-test screens use a fresh real account.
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
  /** Runs before navigation: mocks, tokens. */
  setup?: (page: Page, token: string) => Promise<void>
  /** Runs after navigation: brings the screen into the state to capture. */
  arrange?: (page: Page) => Promise<void>
}

const signedInWithLevel = async (page: Page) => {
  await signInAs(page, 'mock-token')
  await mockApi(page, '/api/users/me', (route) => route.fulfill({ json: ME_B1 }))
  await mockApi(page, '/api/dashboard/summary', (route) => route.fulfill({ json: SUMMARY_B1 }))
}

const SHOTS: Shot[] = [
  { name: 'landing', path: '/', fullPage: true },
  { name: 'register', path: '/register' },
  { name: 'login', path: '/login' },
  { name: 'app-shell', path: '/app', fullPage: true, setup: signedInWithLevel },
  {
    name: 'level-test',
    path: '/app/level-test',
    fullPage: true,
    setup: (page, token) => signInAs(page, token),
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
    content: 'nav[aria-label="Main"].fixed{position:absolute!important} #root>div{position:relative}',
  })
}

let token = ''
test.beforeAll(async ({ request }) => {
  token = (await registerViaApi(request, 'Arjun Mehta', 'shots')).token
})

for (const theme of THEMES) {
  for (const size of SIZES) {
    test.describe(`${size.width}px ${theme}`, () => {
      test.use({ viewport: size, colorScheme: theme })
      for (const shot of SHOTS) {
        test(shot.name, async ({ page }) => {
          await shot.setup?.(page, token)
          await page.goto(shot.path, { waitUntil: 'networkidle' })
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
