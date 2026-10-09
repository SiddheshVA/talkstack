import { NavLink, Outlet } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Flame, Lock } from 'lucide-react'
import { dashboardApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import { Logo } from '@/components/shared/logo'
import { LevelBadge } from '@/components/shared/level-badge'
import { LEVEL_NAMES } from '@/api/types'
import { useAuth } from '@/features/auth/auth-provider'
import { LEVEL_TEST_PATH } from '@/features/auth/route-guards'
import { cn } from '@/lib/utils'
import { NAV_ITEMS } from './nav-items'
import { UserMenu } from './user-menu'

export function AppShell() {
  const { user } = useAuth()
  const summary = useQuery({
    queryKey: queryKeys.dashboardSummary,
    queryFn: ({ signal }) => dashboardApi.summary(signal),
  })
  // The summary applies the display rules (a streak shows 0 after a missed day); /users/me is the fallback
  const streak = summary.data?.streak.displayStreak ?? 0
  const level = summary.data?.currentLevel ?? user?.currentLevel ?? null
  // Without a level every practice page redirects to the level test, so mark them as locked
  const locked = (to: string) => !level && to !== LEVEL_TEST_PATH

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-surface px-4 py-2 shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-sidebar-border bg-sidebar px-4 py-6 lg:flex">
        <NavLink to="/app" className="w-fit rounded-lg px-2" aria-label="TalkStack dashboard">
          <Logo />
        </NavLink>

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Your level</span>
            <LevelBadge level={level} size="sm" />
          </div>
          <p className="text-sm font-medium">{level ? LEVEL_NAMES[level] : 'Take the level test to begin'}</p>
          <div className="h-px bg-border" />
          <StreakLine streak={streak} />
        </div>

        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/app'}
              className={({ isActive }) =>
                cn(
                  'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-surface text-foreground shadow-xs ring-1 ring-border'
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn('size-[18px]', isActive && 'text-coral-strong')} aria-hidden="true" />
                  {label}
                  {locked(to) && (
                    <>
                      <Lock className="ml-auto size-3.5 text-subtle-foreground" aria-hidden="true" />
                      <span className="sr-only">(unlocks after the level test)</span>
                    </>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto">{user && <UserMenu user={user} variant="sidebar" />}</div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 lg:hidden">
          <NavLink to="/app" className="rounded-lg" aria-label="TalkStack dashboard">
            <Logo />
          </NavLink>
          <div className="flex items-center gap-2">
            <LevelBadge level={level} size="sm" />
            {/* Only a running streak earns header space; a zero would be clutter */}
            {streak > 0 && (
              <span className="inline-flex h-6 items-center gap-1 rounded-full bg-amber-soft px-2 text-xs font-medium text-amber-strong">
                <Flame className="size-3.5" aria-hidden="true" />
                <span className="text-data">{streak}</span>
                <span className="sr-only">-day streak</span>
              </span>
            )}
            {user && <UserMenu user={user} variant="compact" />}
          </div>
        </header>

        <main id="main" className="flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          <div className="mx-auto w-full max-w-5xl">
            <Outlet />
          </div>
        </main>

        {/* Mobile bottom navigation */}
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="grid grid-cols-6">
            {NAV_ITEMS.map(({ to, shortLabel, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/app'}
                  className={({ isActive }) =>
                    cn(
                      'flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                      isActive ? 'text-foreground' : 'text-muted-foreground',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cn(
                          'grid h-7 w-12 place-items-center rounded-full transition-colors',
                          isActive && 'bg-coral-soft text-coral-strong',
                        )}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span>{shortLabel}</span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  )
}

function StreakLine({ streak }: { streak: number }) {
  return (
    <div className="flex items-center gap-3">
      <span
        className={cn(
          'grid size-9 place-items-center rounded-xl',
          streak > 0 ? 'bg-amber-soft text-amber-strong' : 'bg-surface-muted text-muted-foreground',
        )}
      >
        <Flame className="size-[18px]" aria-hidden="true" />
      </span>
      <div className="flex flex-col">
        <span className="text-sm font-medium">
          {streak > 0 ? (
            <>
              <span className="text-data">{streak}</span>-day streak
            </>
          ) : (
            'No streak yet'
          )}
        </span>
        <span className="text-xs text-muted-foreground">
          {streak > 0 ? 'Practise today to keep it' : 'Start one today'}
        </span>
      </div>
    </div>
  )
}
