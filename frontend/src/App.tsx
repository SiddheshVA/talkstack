import { createBrowserRouter, Outlet, RouterProvider } from 'react-router'
import { AuthProvider } from '@/features/auth/auth-provider'
import { FullPageLoader, GuestOnly, RequireAuth, RequireLevel } from '@/features/auth/route-guards'
import { RouteError } from '@/pages/route-error'

function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  )
}

/*
 * Route-level code splitting: every page is its own chunk, loaded by the router before it navigates
 * (so the current page stays on screen instead of flashing a fallback). Only the guards stay in the main bundle.
 */
const router = createBrowserRouter([
  {
    element: <Root />,
    HydrateFallback: FullPageLoader,
    errorElement: <RouteError />,
    children: [
      {
        path: '/',
        lazy: async () => ({ Component: (await import('@/pages/landing/landing-page')).LandingPage }),
      },
      {
        element: <GuestOnly />,
        children: [
          {
            path: '/login',
            lazy: async () => ({ Component: (await import('@/pages/login-page')).LoginPage }),
          },
          {
            path: '/register',
            lazy: async () => ({ Component: (await import('@/pages/register-page')).RegisterPage }),
          },
        ],
      },
      {
        path: '/app',
        element: <RequireAuth />,
        children: [
          {
            lazy: async () => ({ Component: (await import('@/features/app-shell/app-shell')).AppShell }),
            children: [
              {
                path: 'level-test',
                lazy: async () => ({
                  Component: (await import('@/pages/app/level-test-page')).LevelTestPage,
                }),
              },
              {
                element: <RequireLevel />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/pages/app/dashboard-page')).DashboardPage,
                    }),
                  },
                  {
                    path: 'daily-words',
                    lazy: async () => ({
                      Component: (await import('@/pages/app/daily-words-page')).DailyWordsPage,
                    }),
                  },
                  {
                    path: 'conversation',
                    lazy: async () => ({
                      Component: (await import('@/pages/app/conversation-page')).ConversationPage,
                    }),
                  },
                  {
                    path: 'conversation/:sessionId',
                    lazy: async () => ({
                      Component: (await import('@/pages/app/conversation-detail-page'))
                        .ConversationDetailPage,
                    }),
                  },
                  {
                    path: 'interview',
                    lazy: async () => ({
                      Component: (await import('@/pages/app/interview-page')).InterviewPage,
                    }),
                  },
                  {
                    path: 'interview/:sessionId',
                    lazy: async () => ({
                      Component: (await import('@/pages/app/interview-detail-page')).InterviewDetailPage,
                    }),
                  },
                  {
                    path: 'mistakes',
                    lazy: async () => ({
                      Component: (await import('@/pages/app/placeholder-pages')).MistakesPage,
                    }),
                  },
                ],
              },
            ],
          },
        ],
      },
      // Design-system reference pages
      {
        path: '/dev',
        lazy: async () => ({
          Component: (await import('@/pages/design/design-system-page')).DesignSystemPage,
        }),
      },
      {
        path: '/dev/orb',
        lazy: async () => ({
          Component: (await import('@/pages/design/voice-orb-demo-page')).VoiceOrbDemoPage,
        }),
      },
      {
        path: '*',
        lazy: async () => ({ Component: (await import('@/pages/not-found-page')).NotFoundPage }),
      },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
