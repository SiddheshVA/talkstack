import { useCallback, useEffect, useReducer, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { interviewApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type {
  CorrectionItem,
  DashboardSummary,
  InterviewAnswerReview,
  InterviewDetail,
  InterviewStartRequest,
  InterviewSummary,
  User,
} from '@/api/types'
import { clearSession, loadSession, saveSession, type StoredSession } from '@/features/practice/session-store'
import { isEndedConflict, toPracticeError } from '@/features/practice/turn-core'
import { useSpeechSynthesis } from '@/hooks/use-speech-synthesis'
import { useReadAloud, useSpeechLang } from '@/lib/voice-settings'
import { initialInterview, interviewReducer } from './interview-machine'

export interface InterviewResults {
  session: InterviewSummary
  answers: InterviewAnswerReview[]
  corrections: CorrectionItem[]
  streakBefore: number | null
  /** Null when the server ended the interview (no streak in the response). */
  streakAfter: number | null
}

export type InterviewScreen =
  | { kind: 'setup' }
  | { kind: 'restoring' }
  | { kind: 'active' }
  | { kind: 'scoring' }
  | { kind: 'results'; data: InterviewResults }

/** Results from a detail response (history, or an interview the server already ended). */
export function resultsFromDetail(
  detail: InterviewDetail,
  streakBefore: number | null = null,
): InterviewResults {
  return {
    session: detail.session,
    answers: detail.answers ?? [],
    corrections: detail.corrections ?? [],
    streakBefore,
    streakAfter: null,
  }
}

/**
 * Runs an interview: the reducer mirrors the server's progress; this hook talks to the API, has the interviewer
 * speak, keeps the session for refreshes and goes to scoring after the closing remark.
 */
export function useInterview(user: User) {
  const queryClient = useQueryClient()
  const voiceOn = useReadAloud()
  const lang = useSpeechLang()
  const tts = useSpeechSynthesis({ level: user.currentLevel ?? 'B1', lang })
  const speakOn = voiceOn && tts.supported

  const [state, dispatch] = useReducer(interviewReducer, undefined, initialInterview)
  const [stored, setStored] = useState<StoredSession | null>(() => loadSession('interview', user.id))
  const [screen, setScreen] = useState<InterviewScreen>(() =>
    stored ? { kind: 'restoring' } : { kind: 'setup' },
  )
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)

  const forget = useCallback(() => {
    clearSession('interview', user.id)
    setStored(null)
  }, [user.id])

  const refreshAfterEnd = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['interviews'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.me })
  }, [queryClient])

  /** The server already ended it: show its results if it was scored, otherwise back to setup. */
  const showEndedByServer = useCallback(
    async (sessionId: number, streakBefore: number | null) => {
      forget()
      try {
        const detail = await interviewApi.get(sessionId)
        if (detail.session.ended && detail.session.contentScore !== null) {
          setScreen({ kind: 'results', data: resultsFromDetail(detail, streakBefore) })
          refreshAfterEnd()
          return
        }
      } catch {
        // Fall through to setup
      }
      setScreen({ kind: 'setup' })
      toast('That interview was closed', {
        description: 'It ended after 30 minutes without an answer. Start a new round whenever you like.',
      })
    },
    [forget, refreshAfterEnd],
  )

  // After a refresh: restore the open interview from the API
  useEffect(() => {
    if (screen.kind !== 'restoring' || !stored) return
    let cancelled = false
    interviewApi
      .get(stored.sessionId)
      .then((detail) => {
        if (cancelled) return
        if (detail.session.ended) {
          void showEndedByServer(stored.sessionId, stored.streakBefore)
          return
        }
        dispatch({ type: 'restored', detail })
        setScreen({ kind: 'active' })
      })
      .catch(() => {
        if (cancelled) return
        forget()
        setScreen({ kind: 'setup' })
      })
    return () => {
      cancelled = true
    }
  }, [screen.kind, stored, showEndedByServer, forget])

  const end = useCallback(async () => {
    tts.stop()
    const sessionId = state.sessionId
    if (state.answers.length === 0) {
      // Nothing answered: close it quietly
      forget()
      setScreen({ kind: 'setup' })
      interviewApi.end(sessionId).catch(() => {})
      return
    }
    dispatch({ type: 'endRequested' })
    setScreen({ kind: 'scoring' })
    try {
      const ended = await interviewApi.end(sessionId)
      forget()
      setScreen({
        kind: 'results',
        data: {
          session: ended.session,
          answers: ended.answers,
          corrections: ended.corrections,
          streakBefore: stored?.streakBefore ?? null,
          streakAfter: ended.currentStreak,
        },
      })
      refreshAfterEnd()
    } catch (error) {
      if (isEndedConflict(error)) {
        void showEndedByServer(sessionId, stored?.streakBefore ?? null)
        return
      }
      dispatch({ type: 'endFailed', error: toPracticeError(error) })
      setScreen({ kind: 'active' })
    }
  }, [tts, state.sessionId, state.answers.length, forget, stored, refreshAfterEnd, showEndedByServer])

  // send() needs the latest end() after the closing remark (it runs after an await)
  const endRef = useLatest(end)

  /** Speaks `text`; the interview moves on when it ends (or straight away without a voice). */
  const say = useCallback(
    (text: string, then: () => void) => {
      if (speakOn) tts.speak(text, then)
      else then()
    },
    [speakOn, tts],
  )

  const start = useCallback(
    async (setup: InterviewStartRequest) => {
      setStarting(true)
      setStartError(null)
      try {
        const started = await interviewApi.start(setup)
        const streakBefore =
          queryClient.getQueryData<DashboardSummary>(queryKeys.dashboardSummary)?.streak.displayStreak ?? null
        const value = { sessionId: started.sessionId, startedAt: Date.now(), streakBefore }
        saveSession('interview', user.id, value)
        setStored(value)
        dispatch({ type: 'started', start: started, speak: speakOn })
        setScreen({ kind: 'active' })
        if (speakOn) {
          tts.speak(`${started.greeting} ${started.firstQuestion}`, () => dispatch({ type: 'speechEnded' }))
        }
      } catch (error) {
        setStartError(toPracticeError(error).message)
      } finally {
        setStarting(false)
      }
    },
    [queryClient, user.id, speakOn, tts],
  )

  const send = useCallback(
    async (text: string, speakingSeconds?: number) => {
      tts.stop()
      dispatch({ type: 'sent', text, id: `user-${Date.now()}` })
      try {
        const response = await interviewApi.answer(state.sessionId, {
          text: text.trim(),
          ...(speakingSeconds ? { speakingSeconds: Math.min(600, speakingSeconds) } : {}),
        })
        dispatch({ type: 'sendSucceeded', response, speak: speakOn })
        if (response.interviewComplete) {
          // The closing remark, then straight to scoring
          say(response.nextQuestion, () => void endRef.current())
        } else if (!(state.mode === 'PRACTICE' && response.evaluation)) {
          // MOCK (or no evaluation): the next question right away; PRACTICE waits for "Next question"
          if (speakOn) tts.speak(response.nextQuestion, () => dispatch({ type: 'speechEnded' }))
        }
      } catch (error) {
        dispatch({ type: 'sendFailed', error: toPracticeError(error) })
        if (isEndedConflict(error)) void showEndedByServer(state.sessionId, stored?.streakBefore ?? null)
      }
    },
    [tts, state.sessionId, state.mode, speakOn, say, showEndedByServer, stored, endRef],
  )

  /** PRACTICE: after reading the feedback, on to the next question. */
  const next = useCallback(() => {
    dispatch({ type: 'continued', speak: speakOn })
    if (speakOn) tts.speak(state.currentQuestion, () => dispatch({ type: 'speechEnded' }))
  }, [speakOn, tts, state.currentQuestion])

  const replay = useCallback(() => {
    if (!tts.supported || !state.currentQuestion) return
    tts.speak(state.currentQuestion, () => dispatch({ type: 'speechEnded' }))
  }, [tts, state.currentQuestion])

  const stopSpeaking = useCallback(() => {
    tts.stop()
    dispatch({ type: 'speechEnded' })
  }, [tts])

  return {
    state,
    dispatch,
    screen,
    startedAt: stored?.startedAt ?? null,
    starting,
    startError,
    coachSpeaking: tts.speaking,
    voiceSupported: tts.supported,
    speakText: (text: string) => tts.speak(text),
    start,
    send,
    next,
    replay,
    stopSpeaking,
    end,
    backToSetup: () => setScreen({ kind: 'setup' }),
  }
}

/** A ref that always holds the latest value (for callbacks that run after an await). */
function useLatest<T>(value: T) {
  const [ref] = useState(() => ({ current: value }))
  useEffect(() => {
    ref.current = value
  })
  return ref
}
