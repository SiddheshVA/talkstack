import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Retry network blips and busy AI models, never client errors
      retry: (failureCount, error) =>
        failureCount < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 502),
    },
    mutations: { retry: false },
  },
})

export const queryKeys = {
  me: ['users', 'me'] as const,
  dashboardSummary: ['dashboard', 'summary'] as const,
  dashboardMistakes: ['dashboard', 'mistakes'] as const,
  dashboardWeakAreas: ['dashboard', 'weak-areas'] as const,
  dailyWordsToday: ['daily-words', 'today'] as const,
  dailyWordsHistory: (status: string, page: number) => ['daily-words', 'history', status, page] as const,
  levelTestHistory: ['level-test', 'history'] as const,
  conversations: (page: number) => ['conversations', 'list', page] as const,
  conversationTopics: (level: string | null) => ['conversations', 'topics', level] as const,
  interviews: (role: string, roundType: string, page: number) =>
    ['interviews', 'list', role, roundType, page] as const,
  interview: (id: number) => ['interviews', 'detail', id] as const,
  conversation: (id: number) => ['conversations', 'detail', id] as const,
}
