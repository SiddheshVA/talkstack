import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { levelTestApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { LevelAssessment, LevelTestQuestion, LevelTestResult, User } from '@/api/types'
import { clearProgress, loadProgress, saveProgress, type LevelTestProgress } from './progress-store'

/** The API's limits for each answer (docs/API.md, "Enums and limits"). */
export const MIN_ANSWER = 20
export const MAX_ANSWER = 2000

export type LevelTestPhase = 'intro' | 'question' | 'analysing' | 'result'

/**
 * What the results screen shows: the submit response, or (after a 409) the stored assessment, which has no
 * mistakes and may lack scores or a summary.
 */
export interface ShownResult {
  level: LevelTestResult['level']
  type: LevelTestResult['type']
  scores: { fluency: number | null; grammar: number | null; vocabulary: number | null }
  strengths: string[]
  weaknesses: string[]
  summary: string | null
  mistakes: LevelTestResult['mistakes']
  fromHistory?: boolean
}

export function isAnswerLongEnough(answer: string) {
  return answer.trim().length >= MIN_ANSWER
}

/**
 * The level test as a small state machine: intro -> questions -> analysing -> result. Answers live in
 * sessionStorage until the test is graded, so a refresh or a detour keeps them.
 */
export function useLevelTest(userId: number) {
  const queryClient = useQueryClient()
  const [progress, setProgress] = useState<LevelTestProgress | null>(() => loadProgress(userId))
  const [phase, setPhase] = useState<LevelTestPhase>(() => (progress ? 'question' : 'intro'))
  const [result, setResult] = useState<ShownResult | null>(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<ApiError | null>(null)

  useEffect(() => {
    if (progress) saveProgress(userId, progress)
  }, [userId, progress])

  /** Starts a new test session. Returns the questions so the caller can read the first one aloud. */
  const begin = useCallback(async (historyCount: number): Promise<LevelTestQuestion[] | null> => {
    setStarting(true)
    setStartError(null)
    try {
      const started = await levelTestApi.start()
      const questions = [...started.questions].sort((a, b) => a.questionIndex - b.questionIndex)
      setProgress({
        sessionId: started.sessionId,
        questions,
        answers: questions.map(() => ''),
        index: 0,
        historyCount,
      })
      setPhase('question')
      return questions
    } catch (error) {
      setStartError(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.')
      return null
    } finally {
      setStarting(false)
    }
  }, [])

  const setAnswer = useCallback((text: string) => {
    setProgress((current) => {
      if (!current) return current
      const answers = [...current.answers]
      answers[current.index] = text
      return { ...current, answers }
    })
  }, [])

  const goTo = useCallback((index: number) => {
    setProgress((current) =>
      current ? { ...current, index: Math.min(Math.max(0, index), current.questions.length - 1) } : current,
    )
    setPhase('question')
  }, [])

  const finish = useCallback(
    (shown: ShownResult) => {
      clearProgress(userId)
      setProgress(null)
      setResult(shown)
      setPhase('result')
      // The new level unlocks practice at once (RequireLevel reads /users/me) and shows in the sidebar
      queryClient.setQueryData<User>(queryKeys.me, (user) =>
        user ? { ...user, currentLevel: shown.level } : user,
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.me })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      void queryClient.invalidateQueries({ queryKey: queryKeys.levelTestHistory })
    },
    [queryClient, userId],
  )

  const submit = useCallback(async () => {
    if (!progress) return
    setPhase('analysing')
    setSubmitError(null)
    const body = {
      answers: progress.answers.map((answer, i) => ({
        questionIndex: progress.questions[i]?.questionIndex ?? i + 1,
        answer: answer.trim(),
      })),
    }
    try {
      finish(await levelTestApi.submit(progress.sessionId, body))
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) {
        setSubmitError(error instanceof ApiError ? error : new ApiError(0, 'Something went wrong.'))
        return
      }
      // 409: graded already (e.g. a double submit), or closed unused after 24 hours
      try {
        const history = await queryClient.fetchQuery({
          queryKey: queryKeys.levelTestHistory,
          queryFn: ({ signal }) => levelTestApi.history(signal),
          staleTime: 0,
        })
        const latest = history[0]
        if (latest && history.length > progress.historyCount) {
          finish(fromAssessment(latest))
          return
        }
        // Closed without a result: start a fresh session and send the same answers again
        const fresh = await levelTestApi.start()
        setProgress((current) => (current ? { ...current, sessionId: fresh.sessionId } : current))
        finish(await levelTestApi.submit(fresh.sessionId, body))
      } catch (retryError) {
        setSubmitError(retryError instanceof ApiError ? retryError : new ApiError(0, 'Something went wrong.'))
      }
    }
  }, [progress, finish, queryClient])

  /** Back from the analysing screen (after an error) to the answers, nothing lost. */
  const backToAnswers = useCallback(() => {
    setSubmitError(null)
    setPhase('question')
  }, [])

  /** Leaves the results and returns to the intro (history, re-test). */
  const reset = useCallback(() => {
    setResult(null)
    setPhase('intro')
  }, [])

  return {
    phase,
    progress,
    result,
    starting,
    startError,
    submitError,
    begin,
    setAnswer,
    goTo,
    submit,
    backToAnswers,
    reset,
  }
}

function fromAssessment(assessment: LevelAssessment): ShownResult {
  return {
    level: assessment.level,
    type: assessment.type,
    scores: {
      fluency: assessment.fluencyScore,
      grammar: assessment.grammarScore,
      vocabulary: assessment.vocabularyScore,
    },
    strengths: assessment.strengths,
    weaknesses: assessment.weaknesses,
    summary: assessment.summary,
    mistakes: [],
    fromHistory: true,
  }
}
