import { Navigate, Outlet, useLocation } from 'react-router'
import { CloudOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LogoMark } from '@/components/shared/logo'
import { useAuth, type LoginState } from './auth-provider'

export const LEVEL_TEST_PATH = '/app/level-test'

export function FullPageLoader() {
  return (
    <div
      className="grid min-h-dvh place-items-center bg-background"
      role="status"
      aria-label="Loading TalkStack"
    >
      <LogoMark className="size-10 animate-pulse" />
    </div>
  )
}

/** We have a token but couldn't reach the server: don't log the user out, let them retry. */
function ConnectionProblem({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4">
      <div role="alert" className="flex max-w-sm flex-col items-center gap-4 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-surface-muted text-muted-foreground">
          <CloudOff className="size-6" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-semibold">Can’t reach TalkStack</h1>
        <p className="text-muted-foreground">Check your connection, then try again. Your progress is safe.</p>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    </div>
  )
}

/**
 * Signed-in users only, and the single redirect to /login: after a logout it starts fresh; otherwise it
 * remembers the page (and after a 401 asks /login to show the "session expired" note).
 */
export function RequireAuth() {
  const { status, sessionEnd, retry } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageLoader />
  if (status === 'error') return <ConnectionProblem onRetry={retry} />
  if (status === 'anonymous') {
    if (sessionEnd === 'logout') return <Navigate to="/login" replace />
    const state: LoginState = {
      from: location.pathname + location.search,
      sessionExpired: sessionEnd === 'expired',
    }
    return <Navigate to="/login" replace state={state} />
  }
  return <Outlet />
}

/** Users without a CEFR level go to the level test first (the backend requires a level for practice). */
export function RequireLevel() {
  const { user } = useAuth()
  if (user && !user.currentLevel) return <Navigate to={LEVEL_TEST_PATH} replace />
  return <Outlet />
}

/**
 * Login and register: signed-in users go to the app. This is also the one place that redirects after a
 * successful login or register (to the page a 401 or the auth guard interrupted, else /app), so the pages
 * don't navigate themselves and two redirects can't race.
 */
export function GuestOnly() {
  const { status } = useAuth()
  const from = (useLocation().state as LoginState | null)?.from
  if (status === 'loading') return <FullPageLoader />
  if (status === 'authenticated') {
    // Only return to pages inside the app (never to an outside URL)
    return <Navigate to={from?.startsWith('/app') ? from : '/app'} replace />
  }
  return <Outlet />
}
