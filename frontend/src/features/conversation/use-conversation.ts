import { useCallback, useEffect, useReducer, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import { conversationApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { ConversationDetail, ConversationSummary, DashboardSummary, User } from '@/api/types'
import { useSpeechSynthesis } from '@/hooks/use-speech-synthesis'
import { useReadAloud, useSpeechLang } from '@/lib/voice-settings'
import {
  conversationReducer,
  initialState,
  type ConversationError,
  type TurnNotes,
} from './conversation-machine'
import {
  clearSession,
  loadSession,
  parseApiDateTime,
  saveSession,
  type StoredSession,
} from '@/features/practice/session-store'

export interface SummaryData {
  session: ConversationSummary
  turns: TurnNotes[]
  streakBefore: number | null
  /** Null when the conversation was ended by the server (no streak in the response). */
  streakAfter: number | null
}

export type Screen =
  | { kind: 'start' }
  | { kind: 'restoring' }
  | { kind: 'active' }
  | { kind: 'scoring' }
  | { kind: 'summary'; data: SummaryData }

function toError(error: unknown): ConversationError {
  if (!(error instanceof ApiError))
    return { kind: 'other', message: 'Something went wrong. Please try again.' }
  if (error.status === 0 || error.status === 502 || error.status === 503) {
    return { kind: 'busy', message: error.message }
  }
  if (error.status === 409 && /reached \d+ messages/i.test(error.message))
    return { kind: 'limit', message: error.message }
  return { kind: 'other', message: error.message }
}

const isEndedConflict = (error: unknown) =>
  error instanceof ApiError && error.status === 409 && /already ended/i.test(error.message)

/** A conversation the server scored (ended with at least one user message). */
const isScored = (detail: ConversationDetail) => detail.session.ended && detail.session.fluencyScore !== null

/**
 * Runs a conversation: the reducer decides the turn flow; this hook talks to the API, speaks the coach's
 * replies, keeps the session id for refreshes and refreshes the dashboard afterwards.
 */
export function useConversation(user: User) {
  const queryClient = useQueryClient()
  const voiceOn = useReadAloud()
  const lang = useSpeechLang()
  const tts = useSpeechSynthesis({ level: user.currentLevel ?? 'B1', lang })
  const speakOn = voiceOn && tts.supported

  const [state, dispatch] = useReducer(conversationReducer, initialState(0, ''))
  const [stored, setStored] = useState<StoredSession | null>(() => loadSession('conversation', user.id))
  const [screen, setScreen] = useState<Screen>(() => (stored ? { kind: 'restoring' } : { kind: 'start' }))
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)

  const speak = useCallback((text: string) => tts.speak(text, () => dispatch({ type: 'speechEnded' })), [tts])

  const forget = useCallback(() => {
    clearSession('conversation', user.id)
    setStored(null)
  }, [user.id])

  const refreshAfterEnd = useCallback(() => {
    // Streak, minutes, scores, mistakes and the history list all change when a conversation ends
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.me })
  }, [queryClient])

  /** The server already ended it (e.g. 30 minutes without a message): show its scores, or start over. */
  const showEndedByServer = useCallback(
    async (sessionId: number, streakBefore: number | null) => {
      forget()
      try {
        const detail = await conversationApi.get(sessionId)
        if (isScored(detail)) {
          const turns = conversationReducer(initialState(0, ''), { type: 'restored', detail }).turns
          setScreen({
            kind: 'summary',
            data: { session: detail.session, turns, streakBefore, streakAfter: null },
          })
          refreshAfterEnd()
          return
        }
      } catch {
        // Fall through to the start screen
      }
      setScreen({ kind: 'start' })
      toast('That conversation was closed', {
        description: 'It ended after 30 minutes without a message. Start a new one whenever you like.',
      })
    },
    [forget, refreshAfterEnd],
  )

  // After a refresh: restore the open conversation from the API
  useEffect(() => {
    if (screen.kind !== 'restoring' || !stored) return
    let cancelled = false
    conversationApi
      .get(stored.sessionId)
      .then((detail) => {
        if (cancelled) return
        if (detail.session.ended) {
          void showEndedByServer(stored.sessionId, stored.streakBefore)
          return
        }
        dispatch({ type: 'restored', detail })
        // A refresh is not a click, so the browser would block speech: wait for the user instead
        setScreen({ kind: 'active' })
      })
      .catch(() => {
        if (cancelled) return
        forget()
        setScreen({ kind: 'start' })
      })
    return () => {
      cancelled = true
    }
  }, [screen.kind, stored, showEndedByServer, forget])

  const start = useCallback(
    async (topic?: string) => {
      setStarting(true)
      setStartError(null)
      try {
        const started = await conversationApi.start(topic)
        const streakBefore =
          queryClient.getQueryData<DashboardSummary>(queryKeys.dashboardSummary)?.streak.displayStreak ?? null
        const value = { sessionId: started.sessionId, startedAt: Date.now(), streakBefore }
        saveSession('conversation', user.id, value)
        setStored(value)
        dispatch({
          type: 'started',
          sessionId: started.sessionId,
          topic: started.topic,
          opening: started.openingMessage,
          speak: speakOn,
        })
        setScreen({ kind: 'active' })
        if (speakOn) speak(started.openingMessage)
      } catch (error) {
        setStartError(toError(error).message)
      } finally {
        setStarting(false)
      }
    },
    [queryClient, user.id, speakOn, speak],
  )

  const send = useCallback(
    async (text: string, speakingSeconds?: number) => {
      const id = `user-${Date.now()}`
      // Sending (e.g. typing while the coach still speaks) silences the coach
      tts.stop()
      dispatch({ type: 'sent', text, id })
      try {
        const response = await conversationApi.send(state.sessionId, {
          text: text.trim(),
          ...(speakingSeconds ? { speakingSeconds } : {}),
        })
        dispatch({ type: 'sendSucceeded', response, speak: speakOn })
        if (speakOn) speak(response.reply)
        // A word used in the conversation counts on the dashboard; mistakes go to the mistake book
        if (response.dailyWordsUsed.length > 0 || response.corrections.length > 0) {
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
        }
      } catch (error) {
        if (isEndedConflict(error)) {
          dispatch({ type: 'sendFailed', error: toError(error) })
          void showEndedByServer(state.sessionId, stored?.streakBefore ?? null)
          return
        }
        dispatch({ type: 'sendFailed', error: toError(error) })
      }
    },
    [state.sessionId, speakOn, speak, tts, queryClient, showEndedByServer, stored],
  )

  const end = useCallback(async () => {
    tts.stop()
    const sessionId = state.sessionId
    const hasUserMessages = state.turns.length > 0
    if (!hasUserMessages) {
      // Nothing to score: close it quietly and go back to the start
      forget()
      setScreen({ kind: 'start' })
      conversationApi.end(sessionId).catch(() => {})
      return
    }
    dispatch({ type: 'endRequested' })
    setScreen({ kind: 'scoring' })
    try {
      const ended = await conversationApi.end(sessionId)
      forget()
      setScreen({
        kind: 'summary',
        data: {
          session: ended.session,
          turns: state.turns,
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
      dispatch({ type: 'endFailed', error: toError(error) })
      setScreen({ kind: 'active' })
    }
  }, [tts, state.sessionId, state.turns, forget, stored, refreshAfterEnd, showEndedByServer])

  const skipSpeech = useCallback(() => {
    tts.stop()
    dispatch({ type: 'speechEnded' })
  }, [tts])

  /** Starts listening: the coach's voice always stops first (the mic never listens while it speaks). */
  const recordStarted = useCallback(() => {
    tts.stop()
    dispatch({ type: 'recordStarted' })
  }, [tts])

  const backToStart = useCallback(() => setScreen({ kind: 'start' }), [])

  return {
    state,
    dispatch,
    screen,
    startedAt: stored?.startedAt ?? null,
    startedAtFromApi: parseApiDateTime,
    starting,
    startError,
    coachSpeaking: tts.speaking,
    voiceSupported: tts.supported,
    start,
    send,
    end,
    skipSpeech,
    recordStarted,
    backToStart,
  }
}
