import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, setUnauthorizedHandler, tokenStore } from '@/api/client'
import { userApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { AuthResponse, User } from '@/api/types'

/** error = we have a token but couldn't load the user (network / server), so we don't know yet. */
type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error'

/** Why the last session ended: a logout, or a 401 (expired or invalid token). */
export type SessionEnd = 'logout' | 'expired' | null

/** Router state for /login: return to `from` after logging in; show a gentle note after a 401. */
export interface LoginState {
  from?: string
  sessionExpired?: boolean
}

interface AuthContextValue {
  status: AuthStatus
  user: User | null
  /** RequireAuth uses it to pick the redirect (see SessionEnd). */
  sessionEnd: SessionEnd
  /** Stores the token and user from register/login. */
  signIn: (response: AuthResponse) => void
  signOut: () => void
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Owns the token and the current user. It never navigates: RequireAuth redirects to /login as soon as the
 * status turns "anonymous" (after a logout or a 401), so there is exactly one redirect and nothing races.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [hasToken, setHasToken] = useState(() => tokenStore.get() !== null)
  const [sessionEnd, setSessionEnd] = useState<SessionEnd>(null)

  const me = useQuery({
    queryKey: queryKeys.me,
    queryFn: ({ signal }) => userApi.me(signal),
    enabled: hasToken,
    staleTime: 60_000,
    // A 401 is final (the client already cleared the token); network or server errors are retried
    retry: (count, error) => !(error instanceof ApiError && error.status === 401) && count < 2,
  })

  const signOut = useCallback(() => {
    tokenStore.clear()
    setHasToken(false)
    setSessionEnd('logout')
    queryClient.clear()
  }, [queryClient])

  useEffect(() => {
    // Called by the API client after a 401 on an authenticated request; it has already cleared the token.
    // On public pages (landing) nothing redirects, so the stale token just goes away quietly.
    setUnauthorizedHandler(() => {
      setHasToken(false)
      setSessionEnd('expired')
      queryClient.clear()
    })
  }, [queryClient])

  const signIn = useCallback(
    (response: AuthResponse) => {
      tokenStore.set(response.token)
      setSessionEnd(null)
      queryClient.clear()
      queryClient.setQueryData(queryKeys.me, response.user)
      setHasToken(true)
    },
    [queryClient],
  )

  const status: AuthStatus = !hasToken
    ? 'anonymous'
    : me.data
      ? 'authenticated'
      : me.isError
        ? 'error'
        : 'loading'

  const { refetch } = me
  const retry = useCallback(() => void refetch(), [refetch])

  const value = useMemo(
    () => ({ status, user: me.data ?? null, sessionEnd, signIn, signOut, retry }),
    [status, me.data, sessionEnd, signIn, signOut, retry],
  )
  return <AuthContext value={value}>{children}</AuthContext>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
