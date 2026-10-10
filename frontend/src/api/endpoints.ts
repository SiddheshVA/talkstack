import { request } from './client'
import type {
  AuthResponse,
  ConversationDetail,
  ConversationEnd,
  ConversationPage,
  ConversationStart,
  ConversationTopics,
  ConversationTurn,
  DailyWordsPage,
  DailyWordsToday,
  DashboardMistakes,
  DashboardSummary,
  DashboardWeakAreas,
  InterviewAnswer,
  InterviewDetail,
  InterviewEnd,
  InterviewPage,
  InterviewStart,
  InterviewStartRequest,
  RoundType,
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

export const conversationApi = {
  /** Suggested topics for a level (default: the user's level). No AI call. */
  topics: (level?: string | null, signal?: AbortSignal) =>
    request<ConversationTopics>('/api/conversations/topics', { query: { level }, ...withSignal(signal) }),
  /** One AI call (the opening message). Without a topic the server picks one for the user's level. */
  start: (topic?: string) =>
    request<ConversationStart>('/api/conversations/start', { method: 'POST', body: topic ? { topic } : {} }),
  /** One AI call: the reply plus up to 5 corrections. speakingSeconds only for voice input (1-600). */
  send: (id: number, body: { text: string; speakingSeconds?: number }) =>
    request<ConversationTurn>(`/api/conversations/${id}/messages`, { method: 'POST', body }),
  /** Scores the conversation (one AI call) if the user wrote anything; otherwise just closes it. */
  end: (id: number) => request<ConversationEnd>(`/api/conversations/${id}/end`, { method: 'POST' }),
  get: (id: number, signal?: AbortSignal) =>
    request<ConversationDetail>(`/api/conversations/${id}`, withSignal(signal)),
  list: (page: number, size: number, signal?: AbortSignal) =>
    request<ConversationPage>('/api/conversations', { query: { page, size }, ...withSignal(signal) }),
}

export const interviewApi = {
  /** One AI call: the greeting and the first question. */
  start: (body: InterviewStartRequest) =>
    request<InterviewStart>('/api/interviews/start', { method: 'POST', body }),
  /** One AI call: the next question (a follow-up or the next main one); PRACTICE also gets the evaluation. */
  answer: (id: number, body: { text: string; speakingSeconds?: number }) =>
    request<InterviewAnswer>(`/api/interviews/${id}/answers`, { method: 'POST', body }),
  /** Scores the interview (one AI call) if anything was answered; returns every answer with its evaluation. */
  end: (id: number) => request<InterviewEnd>(`/api/interviews/${id}/end`, { method: 'POST' }),
  get: (id: number, signal?: AbortSignal) =>
    request<InterviewDetail>(`/api/interviews/${id}`, withSignal(signal)),
  list: (
    params: { role?: string | undefined; roundType?: RoundType | undefined; page: number; size: number },
    signal?: AbortSignal,
  ) => request<InterviewPage>('/api/interviews', { query: params, ...withSignal(signal) }),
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
