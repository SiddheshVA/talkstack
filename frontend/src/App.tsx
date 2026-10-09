import { createBrowserRouter, Link, RouterProvider } from 'react-router'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/shared/logo'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { NotFoundPage } from '@/pages/not-found-page'

/** Temporary home until the real screens land. */
function HomePage() {
  return (
    <main className="paper-grid flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-4 text-center">
      <Logo />
      <VoiceOrb state="idle" size={140} />
      <h1 className="max-w-md text-4xl font-semibold">Speak up. Mistakes welcome.</h1>
      <p className="max-w-sm text-muted-foreground">
        The screens are on their way. The design system is ready.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link to="/dev">See the components</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/dev/orb">Meet the voice orb</Link>
        </Button>
      </div>
    </main>
  )
}

/** Shown while a lazy route's code loads on first visit. */
function RouteLoading() {
  return <div className="min-h-dvh bg-background" role="status" aria-label="Loading" />
}

const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  // Dev-only reference pages, loaded on demand
  {
    path: '/dev',
    HydrateFallback: RouteLoading,
    lazy: async () => ({ Component: (await import('@/pages/design/design-system-page')).DesignSystemPage }),
  },
  {
    path: '/dev/orb',
    HydrateFallback: RouteLoading,
    lazy: async () => ({ Component: (await import('@/pages/design/voice-orb-demo-page')).VoiceOrbDemoPage }),
  },
  { path: '*', element: <NotFoundPage /> },
])

export function App() {
  return <RouterProvider router={router} />
}
