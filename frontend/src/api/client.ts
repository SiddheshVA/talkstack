/**
 * Thin fetch wrapper for the TalkStack API (see docs/API.md). Requests go to /api, which Vite proxies to the
 * backend in development. The JWT lives in localStorage and is sent on every request.
 */

const TOKEN_KEY = 'talkstack.token'

/** The backend's error body (docs/API.md, "Errors"). Not in the OpenAPI spec, so it is declared here. */
export interface ErrorBody {
  status: number
  error: string
  message: string
  fieldErrors?: Record<string, string>
  timestamp?: string
}

export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }

  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).length > 0
  }
}

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      // Storage blocked (private mode): the session lasts until the tab closes
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      // Nothing stored
    }
  },
}

type UnauthorizedHandler = () => void
let onUnauthorized: UnauthorizedHandler = () => {
  window.location.assign('/login')
}

/** The router installs a handler so a 401 navigates without a full page reload. */
export function setUnauthorizedHandler(handler: UnauthorizedHandler) {
  onUnauthorized = handler
}

type Query = Record<string, string | number | boolean | null | undefined>

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Query
  signal?: AbortSignal
  /** false for the public auth endpoints: never send a (possibly stale) token there. */
  auth?: boolean
}

const MESSAGES_BY_STATUS: Record<number, string> = {
  404: 'We couldn’t find that.',
  502: 'The coach gave an unusable answer. Please try again.',
  503: 'The coach is busy right now. Please try again in a moment.',
}

export async function request<T>(
  path: string,
  { method = 'GET', body, query, signal, auth = true }: RequestOptions = {},
): Promise<T> {
  const token = auth ? tokenStore.get() : null
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(withQuery(path, query), {
      method,
      headers,
      body: body === undefined ? null : JSON.stringify(body),
      signal: signal ?? null,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'Can’t reach TalkStack. Check your connection and try again.')
  }

  if (response.status === 401 && token) {
    // The session expired or the token is invalid. A 401 without a token (wrong login) is a normal form error.
    tokenStore.clear()
    onUnauthorized()
  }

  if (!response.ok) {
    const error = await readError(response)
    throw new ApiError(
      response.status,
      MESSAGES_BY_STATUS[response.status] ?? error?.message ?? 'Something went wrong. Please try again.',
      error?.fieldErrors,
    )
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

async function readError(response: Response): Promise<ErrorBody | null> {
  try {
    return (await response.json()) as ErrorBody
  } catch {
    return null
  }
}

function withQuery(path: string, query?: Query) {
  if (!query) return path
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  const search = params.toString()
  return search ? `${path}?${search}` : path
}
