/** Friendly names for the generated OpenAPI schemas (regenerate with `npm run api:types`). */
import type { components } from './schema'

type Schemas = components['schemas']

export type CefrLevel = Schemas['UserResponse']['currentLevel'] & string
export type User = Schemas['UserResponse']
export type AuthResponse = Schemas['AuthResponse']
export type RegisterRequest = Schemas['RegisterRequest']
export type LoginRequest = Schemas['LoginRequest']
export type DashboardSummary = Schemas['DashboardSummaryResponse']
export type DashboardMistakes = Schemas['DashboardMistakesResponse']
export type DashboardWeakAreas = Schemas['DashboardWeakAreasResponse']
export type DailyWordsToday = Schemas['DailyWordsTodayResponse']
export type DailyWord = Schemas['DailyWordResponse']
export type DailyWordsPage = Schemas['PageResponseDailyWordResponse']
export type WordPracticeResult = Schemas['WordPracticeResponse']
export type WordStatus = DailyWord['status']
export type WordCategory = NonNullable<DailyWord['category']>
export type LevelTestStart = Schemas['LevelTestStartResponse']
export type LevelTestQuestion = Schemas['Question']
export type LevelTestResult = Schemas['LevelTestResultResponse']
export type LevelTestSubmit = Schemas['LevelTestSubmitRequest']
export type LevelAssessment = Schemas['LevelAssessmentResponse']
export type MistakeType = Schemas['MistakeItem']['type']
export type CorrectionItem = Schemas['CorrectionItem']
export type ConversationStart = Schemas['ConversationStartResponse']
export type ConversationTurn = Schemas['ConversationTurnResponse']
export type ConversationEnd = Schemas['ConversationEndResponse']
export type ConversationSummary = Schemas['ConversationSummaryResponse']
export type ConversationDetail = Schemas['ConversationDetailResponse']
export type ConversationListItem = Schemas['ConversationListItem']
export type ConversationPage = Schemas['PageResponseConversationListItem']
export type MessageItem = Schemas['MessageItem']
export type ConversationTopics = Schemas['ConversationTopicsResponse']
export type InterviewStartRequest = Schemas['InterviewStartRequest']
export type InterviewStart = Schemas['InterviewStartResponse']
export type InterviewAnswer = Schemas['InterviewAnswerResponse']
export type AnswerEvaluation = Schemas['AnswerEvaluation']
export type InterviewEnd = Schemas['InterviewEndResponse']
export type InterviewSummary = Schemas['InterviewSummaryResponse']
export type InterviewAnswerReview = Schemas['InterviewAnswerReview']
export type InterviewDetail = Schemas['InterviewDetailResponse']
export type InterviewListItem = Schemas['InterviewListItem']
export type InterviewPage = Schemas['PageResponseInterviewListItem']
export type RoundType = InterviewStartRequest['roundType']
export type InterviewDifficulty = InterviewStartRequest['difficulty']
export type InterviewMode = InterviewStartRequest['mode']

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const satisfies readonly CefrLevel[]

export const LEVEL_NAMES: Record<CefrLevel, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper intermediate',
  C1: 'Advanced',
  C2: 'Proficient',
}
