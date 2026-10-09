import { request } from './client'
import type {
  AuthResponse,
  DailyWordsPage,
  DailyWordsToday,
  DashboardMistakes,
  DashboardSummary,
  DashboardWeakAreas,
  LevelAssessment,
  LevelTestResult,
  LevelTestStart,
  LevelTestSubmit,
  LoginRequest,
  RegisterRequest,
  User,
  WordPracticeResult,
  WordStatus,
} from './types'

export const authApi = {
  register: (body: RegisterRequest) =>
    request<AuthResponse>('/api/auth/register', { method: 'POST', body, auth: false }),
  login: (body: LoginRequest) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body, auth: false }),
}

export const userApi = {
  me: (signal?: AbortSignal) => request<User>('/api/users/me', signal ? { signal } : {}),
}

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {})

export const dashboardApi = {
  summary: (signal?: AbortSignal) => request<DashboardSummary>('/api/dashboard/summary', withSignal(signal)),
  mistakes: (signal?: AbortSignal) =>
    request<DashboardMistakes>('/api/dashboard/mistakes', { query: { range: '30d' }, ...withSignal(signal) }),
  weakAreas: (signal?: AbortSignal) =>
    request<DashboardWeakAreas>('/api/dashboard/weak-areas', withSignal(signal)),
}

export const levelTestApi = {
  start: () => request<LevelTestStart>('/api/level-test/start', { method: 'POST' }),
  /** One AI call; usually a few seconds. 503/502 leave the test open, so the same request can be retried. */
  submit: (sessionId: number, body: LevelTestSubmit) =>
    request<LevelTestResult>(`/api/level-test/${sessionId}/submit`, { method: 'POST', body }),
  history: (signal?: AbortSignal) =>
    request<LevelAssessment[]>('/api/level-test/history', withSignal(signal)),
}

export const dailyWordsApi = {
  /** The first call of the day generates the words (one AI call). */
  today: (signal?: AbortSignal) => request<DailyWordsToday>('/api/daily-words/today', withSignal(signal)),
  /** One AI call: correct marks the word LEARNED (counts for the streak); not correct keeps it PENDING. */
  practice: (id: number, sentence: string) =>
    request<WordPracticeResult>(`/api/daily-words/${id}/practice`, { method: 'POST', body: { sentence } }),
  history: (params: { status?: WordStatus | undefined; page: number; size: number }, signal?: AbortSignal) =>
    request<DailyWordsPage>('/api/daily-words/history', {
      query: { status: params.status, page: params.page, size: params.size },
      ...withSignal(signal),
    }),
}
