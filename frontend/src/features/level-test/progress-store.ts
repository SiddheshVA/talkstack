import type { LevelTestQuestion } from '@/api/types'

/** A level test in progress, kept in sessionStorage so a refresh (or leaving and coming back) resumes it. */
export interface LevelTestProgress {
  sessionId: number
  questions: LevelTestQuestion[]
  answers: string[]
  /** The question on screen (0-based). */
  index: number
  /** Assessments the user had when this test started: on a 409, more means this test was already graded. */
  historyCount: number
}

const key = (userId: number) => `talkstack.levelTest.${userId}`

export function loadProgress(userId: number): LevelTestProgress | null {
  try {
    const raw = sessionStorage.getItem(key(userId))
    if (!raw) return null
    const value = JSON.parse(raw) as LevelTestProgress
    const valid =
      typeof value.sessionId === 'number' &&
      Array.isArray(value.questions) &&
      value.questions.length > 0 &&
      Array.isArray(value.answers) &&
      value.answers.length === value.questions.length
    return valid ? { ...value, index: Math.min(Math.max(0, value.index), value.questions.length - 1) } : null
  } catch {
    return null
  }
}

export function saveProgress(userId: number, progress: LevelTestProgress) {
  try {
    sessionStorage.setItem(key(userId), JSON.stringify(progress))
  } catch {
    // Storage blocked: progress lasts until the tab reloads
  }
}

export function clearProgress(userId: number) {
  try {
    sessionStorage.removeItem(key(userId))
  } catch {
    // Nothing stored
  }
}
