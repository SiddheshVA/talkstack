import type { ConversationDetail, ConversationTurn, CorrectionItem } from '@/api/types'
import { MAX_USER_MESSAGES } from './topics'

/*
 * The turn flow of a conversation as a pure reducer (push-to-talk):
 *
 *   ai-speaking --(speech ends / skip)--> idle --(mic)--> recording --(stop)--> review --(send)--> sending
 *        ^                                 |  ^                                     |               |
 *        |                                 |  +--------------- (type + send) -------+               |
 *        +------------------------------- (reply arrives, voice on) ---------------------------------+
 *
 * The mic never listens while the coach speaks: starting a recording ends the speaking phase (the page stops
 * the voice first). Side effects (speech, API calls) live in the page; this file only decides what happens.
 */

export type Phase = 'ai-speaking' | 'idle' | 'recording' | 'review' | 'sending' | 'ending'

export interface ChatMessage {
  id: string
  sender: 'AI' | 'USER'
  text: string
  /** USER messages: the 1-based turn number, which links the message to its notes. */
  turn?: number
  /** A USER message waiting for the server (removed again if sending fails). */
  pending?: boolean
}

/** What the coach noticed in one user turn. */
export interface TurnNotes {
  turn: number
  messageId: string
  corrections: CorrectionItem[]
  fillerWords: string[]
  dailyWordsUsed: string[]
}

export type ConversationError =
  | { kind: 'busy'; message: string } // 502/503/network: retry
  | { kind: 'limit'; message: string } // 30 messages reached: end to see scores
  | { kind: 'other'; message: string }

export interface ConversationState {
  sessionId: number
  topic: string
  phase: Phase
  messages: ChatMessage[]
  /** Oldest first. */
  turns: TurnNotes[]
  /** Text waiting to be sent (after a recording, while typing, or kept after a failed send). */
  draft: string
  messagesLeft: number
  error: ConversationError | null
  /** Key of the correction highlighted from the transcript (see correctionKey). */
  highlighted: string | null
}

export type ConversationAction =
  | { type: 'started'; sessionId: number; topic: string; opening: string; speak: boolean }
  | { type: 'restored'; detail: ConversationDetail }
  | { type: 'speechEnded' }
  | { type: 'recordStarted' }
  | { type: 'recordStopped'; text: string }
  | { type: 'draftChanged'; text: string }
  | { type: 'sent'; text: string; id: string }
  | { type: 'sendSucceeded'; response: ConversationTurn; speak: boolean }
  | { type: 'sendFailed'; error: ConversationError }
  | { type: 'highlight'; key: string | null }
  | { type: 'endRequested' }
  | { type: 'endFailed'; error: ConversationError }
  | { type: 'dismissError' }

export const correctionKey = (turn: number, index: number) => `${turn}-${index}`

const READY_FOR_INPUT: Phase[] = ['idle', 'review', 'ai-speaking']

export function initialState(sessionId: number, topic: string): ConversationState {
  return {
    sessionId,
    topic,
    phase: 'idle',
    messages: [],
    turns: [],
    draft: '',
    messagesLeft: MAX_USER_MESSAGES,
    error: null,
    highlighted: null,
  }
}

export function conversationReducer(state: ConversationState, action: ConversationAction): ConversationState {
  switch (action.type) {
    case 'started':
      return {
        ...initialState(action.sessionId, action.topic),
        messages: [{ id: 'ai-0', sender: 'AI', text: action.opening }],
        phase: action.speak ? 'ai-speaking' : 'idle',
      }

    case 'restored':
      return restore(action.detail)

    case 'speechEnded':
      return state.phase === 'ai-speaking' ? { ...state, phase: 'idle' } : state

    case 'recordStarted':
      // Never while sending or scoring; from ai-speaking only after the page stopped the voice
      if (!READY_FOR_INPUT.includes(state.phase) || state.messagesLeft <= 0) return state
      return { ...state, phase: 'recording', error: null }

    case 'recordStopped':
      if (state.phase !== 'recording') return state
      // Nothing heard: back to waiting; otherwise the text can be reviewed (or is sent right away by the page)
      return action.text.trim()
        ? { ...state, phase: 'review', draft: action.text }
        : { ...state, phase: state.draft.trim() ? 'review' : 'idle' }

    case 'draftChanged':
      return { ...state, draft: action.text }

    case 'sent': {
      const text = action.text.trim()
      if (!text || state.phase === 'sending' || state.phase === 'ending' || state.messagesLeft <= 0)
        return state
      return {
        ...state,
        phase: 'sending',
        draft: '',
        error: null,
        messages: [...state.messages, { id: action.id, sender: 'USER', text, pending: true }],
      }
    }

    case 'sendSucceeded': {
      const pending = state.messages.find((m) => m.pending)
      if (!pending) return state
      const turn = state.turns.length + 1
      const { response } = action
      return {
        ...state,
        phase: action.speak ? 'ai-speaking' : 'idle',
        messagesLeft: response.userMessagesLeft,
        messages: [
          ...state.messages.map((m) => (m.id === pending.id ? { ...m, pending: false, turn } : m)),
          { id: `ai-${turn}`, sender: 'AI', text: response.reply },
        ],
        turns: [
          ...state.turns,
          {
            turn,
            messageId: pending.id,
            corrections: response.corrections,
            fillerWords: response.fillerWords,
            dailyWordsUsed: response.dailyWordsUsed,
          },
        ],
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

/** Rebuilds the state after a refresh from GET /api/conversations/{id}. */
function restore(detail: ConversationDetail): ConversationState {
  const { session } = detail
  let turn = 0
  const messages: ChatMessage[] = detail.messages.map((m, i) =>
    m.sender === 'USER'
      ? { id: `user-${i}`, sender: 'USER', text: m.text, turn: ++turn }
      : { id: `ai-${i}`, sender: 'AI', text: m.text },
  )
  return {
    ...initialState(session.sessionId, session.topic),
    messages,
    turns: assignCorrections(messages, detail.corrections),
    messagesLeft: Math.max(0, MAX_USER_MESSAGES - session.userMessageCount),
  }
}

/**
 * The detail endpoint lists corrections for the whole session without saying which message they belong to.
 * Each correction's originalText is copied from the user's text, so match it to the first user message (in
 * order) that contains it.
 */
export function assignCorrections(messages: ChatMessage[], corrections: CorrectionItem[]): TurnNotes[] {
  const userMessages = messages.filter((m) => m.sender === 'USER' && m.turn !== undefined)
  const turns: TurnNotes[] = userMessages.map((m) => ({
    turn: m.turn!,
    messageId: m.id,
    corrections: [],
    fillerWords: [],
    dailyWordsUsed: [],
  }))
  let from = 0
  for (const correction of corrections) {
    const needle = correction.originalText.toLowerCase()
    let index = userMessages.findIndex((m, i) => i >= from && m.text.toLowerCase().includes(needle))
    if (index === -1) index = userMessages.findIndex((m) => m.text.toLowerCase().includes(needle))
    if (index === -1) continue
    turns[index]!.corrections.push(correction)
    from = index // corrections come in conversation order
  }
  return turns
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

/** User turns used so far (the API allows MAX_USER_MESSAGES). */
export const turnsUsed = (state: ConversationState) => MAX_USER_MESSAGES - state.messagesLeft

/** All corrections in the conversation so far. */
export const countCorrections = (turns: TurnNotes[]) => turns.reduce((n, t) => n + t.corrections.length, 0)
