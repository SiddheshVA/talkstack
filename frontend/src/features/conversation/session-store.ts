/** The active conversation, kept in sessionStorage so a refresh resumes it (GET /api/conversations/{id}). */
export interface StoredConversation {
  sessionId: number
  /** When it started (epoch ms), for the elapsed-time display. */
  startedAt: number
  /** The streak shown before this conversation, to show "6 -> 7 days" at the end. */
  streakBefore: number | null
}

const key = (userId: number) => `talkstack.conversation.${userId}`

export function loadConversation(userId: number): StoredConversation | null {
  try {
    const raw = sessionStorage.getItem(key(userId))
    const value = raw ? (JSON.parse(raw) as StoredConversation) : null
    return value && typeof value.sessionId === 'number' ? value : null
  } catch {
    return null
  }
}

export function saveConversation(userId: number, value: StoredConversation) {
  try {
    sessionStorage.setItem(key(userId), JSON.stringify(value))
  } catch {
    // Storage blocked: a refresh starts over
  }
}

export function clearConversation(userId: number) {
  try {
    sessionStorage.removeItem(key(userId))
  } catch {
    // Nothing stored
  }
}

/** The API's date-times are Asia/Kolkata without a zone. */
export function parseApiDateTime(value: string) {
  return new Date(`${value}+05:30`).getTime()
}
