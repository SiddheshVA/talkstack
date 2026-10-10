/**
 * The open practice session (conversation or interview), kept in sessionStorage so a refresh resumes it from
 * the API. One store per kind and user.
 */
export interface StoredSession {
  sessionId: number
  /** When it started (epoch ms), for the elapsed-time display. */
  startedAt: number
  /** The streak shown before the session, to show "6 -> 7 days" at the end. */
  streakBefore: number | null
}

export type SessionKind = 'conversation' | 'interview'

const key = (kind: SessionKind, userId: number) => `talkstack.${kind}.${userId}`

export function loadSession(kind: SessionKind, userId: number): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(key(kind, userId))
    const value = raw ? (JSON.parse(raw) as StoredSession) : null
    return value && typeof value.sessionId === 'number' ? value : null
  } catch {
    return null
  }
}

export function saveSession(kind: SessionKind, userId: number, value: StoredSession) {
  try {
    sessionStorage.setItem(key(kind, userId), JSON.stringify(value))
  } catch {
    // Storage blocked: a refresh starts over
  }
}

export function clearSession(kind: SessionKind, userId: number) {
  try {
    sessionStorage.removeItem(key(kind, userId))
  } catch {
    // Nothing stored
  }
}

/** The API's date-times are Asia/Kolkata without a zone. */
export function parseApiDateTime(value: string) {
  return new Date(`${value}+05:30`).getTime()
}
