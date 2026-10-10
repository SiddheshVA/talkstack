import { ApiError } from '@/api/client'
import type { CorrectionItem } from '@/api/types'

/*
 * The part of a spoken-practice turn flow that conversation and interview share (push-to-talk):
 *
 *   ai-speaking --(speech ends / skip)--> idle --(mic)--> recording --(stop)--> review --(send)--> sending
 *
 * Each feature's reducer handles its own actions (start, restore, a successful reply) and passes everything
 * else to coreReducer. Side effects (speech, API calls) live in the feature's hook.
 */

export type CorePhase = 'ai-speaking' | 'idle' | 'recording' | 'review' | 'sending' | 'ending'

export interface ChatMessage {
  id: string
  sender: 'AI' | 'USER'
  text: string
  /** USER messages: the 1-based turn number, which links the message to its notes. */
  turn?: number
  /** A USER message waiting for the server (removed again if sending fails). */
  pending?: boolean
  /** A small label on an AI message, e.g. "Follow-up". */
  badge?: string
}

/** Notes attached to one user turn; features extend this with their own fields. */
export interface TurnNotesBase {
  turn: number
  messageId: string
  corrections: CorrectionItem[]
}

export type PracticeError =
  | { kind: 'busy'; message: string } // 502/503/network: retry
  | { kind: 'limit'; message: string } // the session is full: end to see scores
  | { kind: 'other'; message: string }

export interface TurnCore<P extends string = CorePhase> {
  phase: P
  messages: ChatMessage[]
  /** Text waiting to be sent (after a recording, while typing, or kept after a failed send). */
  draft: string
  error: PracticeError | null
  /** Key of the correction highlighted from the transcript (see correctionKey). */
  highlighted: string | null
}

export type CoreAction =
  | { type: 'speechEnded' }
  | { type: 'recordStarted' }
  | { type: 'recordStopped'; text: string }
  | { type: 'draftChanged'; text: string }
  | { type: 'sent'; text: string; id: string }
  | { type: 'sendFailed'; error: PracticeError }
  | { type: 'highlight'; key: string | null }
  | { type: 'endRequested' }
  | { type: 'endFailed'; error: PracticeError }
  | { type: 'dismissError' }

const INPUT_PHASES: string[] = ['idle', 'review', 'ai-speaking']

/**
 * Shared transitions. `canSend` lets a feature add its own rule (e.g. the 30-message limit); `canRecord` the
 * same for starting the mic.
 */
export function coreReducer<S extends TurnCore<string>>(
  state: S,
  action: CoreAction,
  rules: { canSend?: (state: S) => boolean } = {},
): S {
  const allowed = rules.canSend?.(state) ?? true
  switch (action.type) {
    case 'speechEnded':
      return state.phase === 'ai-speaking' ? { ...state, phase: 'idle' } : state

    case 'recordStarted':
      // Never while sending or scoring; from ai-speaking only after the page stopped the voice
      if (!INPUT_PHASES.includes(state.phase) || !allowed) return state
      return { ...state, phase: 'recording', error: null }

    case 'recordStopped':
      if (state.phase !== 'recording') return state
      // Nothing heard: back to waiting; otherwise the text can be reviewed (or is sent right away)
      return action.text.trim()
        ? { ...state, phase: 'review', draft: action.text }
        : { ...state, phase: state.draft.trim() ? 'review' : 'idle' }

    case 'draftChanged':
      return { ...state, draft: action.text }

    case 'sent': {
      const text = action.text.trim()
      if (!text || state.phase === 'sending' || state.phase === 'ending' || !allowed) return state
      return {
        ...state,
        phase: 'sending',
        draft: '',
        error: null,
        messages: [...state.messages, { id: action.id, sender: 'USER', text, pending: true }],
      }
    }

    case 'sendFailed': {
      const pending = state.messages.find((m) => m.pending)
      return {
        ...state,
        phase: 'idle',
        // The message goes back into the input, so nothing the user said is lost
        draft: pending?.text ?? state.draft,
        messages: state.messages.filter((m) => !m.pending),
        error: action.error,
      }
    }

    case 'highlight':
      return { ...state, highlighted: action.key }

    case 'endRequested':
      return state.phase === 'sending' ? state : { ...state, phase: 'ending', error: null }

    case 'endFailed':
      return { ...state, phase: 'idle', error: action.error }

    case 'dismissError':
      return { ...state, error: null }
  }
}

/** Confirms the pending user message as turn `turn`; returns the new messages and the confirmed message. */
export function confirmPending(messages: ChatMessage[], turn: number) {
  const pending = messages.find((m) => m.pending)
  return {
    pending,
    messages: messages.map((m) => (m.id === pending?.id ? { ...m, pending: false, turn } : m)),
  }
}

export const correctionKey = (turn: number, index: number) => `${turn}-${index}`

/**
 * Detail endpoints list corrections for the whole session without saying which message they belong to. Each
 * correction's originalText is copied from the user's text, so match it to the first user message (in order)
 * that contains it. Returns the corrections per user message, in message order.
 */
export function matchCorrections(messages: ChatMessage[], corrections: CorrectionItem[]): CorrectionItem[][] {
  const userMessages = messages.filter((m) => m.sender === 'USER' && m.turn !== undefined)
  const result: CorrectionItem[][] = userMessages.map(() => [])
  let from = 0
  for (const correction of corrections) {
    const needle = correction.originalText.toLowerCase()
    let index = userMessages.findIndex((m, i) => i >= from && m.text.toLowerCase().includes(needle))
    if (index === -1) index = userMessages.findIndex((m) => m.text.toLowerCase().includes(needle))
    if (index === -1) continue
    result[index]!.push(correction)
    from = index // corrections come in session order
  }
  return result
}

export interface TextSegment {
  text: string
  /** Set for a corrected phrase: the key of its correction. */
  key?: string
}

/** Splits a user message into plain text and corrected phrases (case-insensitive, first match, no overlaps). */
export function markCorrections(text: string, turn: number, corrections: CorrectionItem[]): TextSegment[] {
  const lower = text.toLowerCase()
  const ranges: { start: number; end: number; key: string }[] = []
  corrections.forEach((correction, index) => {
    const needle = correction.originalText.toLowerCase()
    if (!needle) return
    let start = lower.indexOf(needle)
    while (start !== -1 && ranges.some((r) => start < r.end && start + needle.length > r.start)) {
      start = lower.indexOf(needle, start + 1)
    }
    if (start !== -1) ranges.push({ start, end: start + needle.length, key: correctionKey(turn, index) })
  })
  ranges.sort((a, b) => a.start - b.start)
  const segments: TextSegment[] = []
  let cursor = 0
  for (const range of ranges) {
    if (range.start > cursor) segments.push({ text: text.slice(cursor, range.start) })
    segments.push({ text: text.slice(range.start, range.end), key: range.key })
    cursor = range.end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) })
  return segments
}

/** Maps an API failure to what the user sees: retry for a busy AI, end for a full session. */
export function toPracticeError(
  error: unknown,
  limitPattern = /reached \d+ messages|questions have been answered/i,
): PracticeError {
  if (!(error instanceof ApiError))
    return { kind: 'other', message: 'Something went wrong. Please try again.' }
  if (error.status === 0 || error.status === 502 || error.status === 503)
    return { kind: 'busy', message: error.message }
  if (error.status === 409 && limitPattern.test(error.message))
    return { kind: 'limit', message: error.message }
  return { kind: 'other', message: error.message }
}

export const isEndedConflict = (error: unknown) =>
  error instanceof ApiError && error.status === 409 && /already ended/i.test(error.message)
