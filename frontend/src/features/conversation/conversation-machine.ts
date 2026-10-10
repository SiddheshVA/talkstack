import type { ConversationDetail, ConversationTurn } from '@/api/types'
import {
  confirmPending,
  coreReducer,
  matchCorrections,
  type ChatMessage,
  type CoreAction,
  type CorePhase,
  type PracticeError,
  type TurnCore,
  type TurnNotesBase,
} from '@/features/practice/turn-core'
import { MAX_USER_MESSAGES } from './topics'

/*
 * A conversation on top of the shared turn flow (features/practice/turn-core.ts): this file adds starting,
 * restoring, the coach's replies with their notes, and the 30-message limit.
 */

export { correctionKey, markCorrections } from '@/features/practice/turn-core'
export type { ChatMessage } from '@/features/practice/turn-core'
export type Phase = CorePhase
export type ConversationError = PracticeError

/** What the coach noticed in one user turn. */
export interface TurnNotes extends TurnNotesBase {
  fillerWords: string[]
  dailyWordsUsed: string[]
}

export interface ConversationState extends TurnCore<Phase> {
  sessionId: number
  topic: string
  /** Oldest first. */
  turns: TurnNotes[]
  messagesLeft: number
}

export type ConversationAction =
  | CoreAction
  | { type: 'started'; sessionId: number; topic: string; opening: string; speak: boolean }
  | { type: 'restored'; detail: ConversationDetail }
  | { type: 'sendSucceeded'; response: ConversationTurn; speak: boolean }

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

const hasMessagesLeft = (state: ConversationState) => state.messagesLeft > 0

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

    case 'sendSucceeded': {
      const turn = state.turns.length + 1
      const { pending, messages } = confirmPending(state.messages, turn)
      if (!pending) return state
      const { response } = action
      return {
        ...state,
        phase: action.speak ? 'ai-speaking' : 'idle',
        messagesLeft: response.userMessagesLeft,
        messages: [...messages, { id: `ai-${turn}`, sender: 'AI', text: response.reply }],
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

    default:
      return coreReducer(state, action, { canSend: hasMessagesLeft })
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

/** Corrections from a detail response, matched to their user messages (see matchCorrections). */
export function assignCorrections(
  messages: ChatMessage[],
  corrections: ConversationDetail['corrections'],
): TurnNotes[] {
  const perMessage = matchCorrections(messages, corrections)
  return messages
    .filter((m) => m.sender === 'USER' && m.turn !== undefined)
    .map((m, i) => ({
      turn: m.turn!,
      messageId: m.id,
      corrections: perMessage[i] ?? [],
      fillerWords: [],
      dailyWordsUsed: [],
    }))
}

/** User turns used so far (the API allows MAX_USER_MESSAGES). */
export const turnsUsed = (state: ConversationState) => MAX_USER_MESSAGES - state.messagesLeft

/** All corrections in the conversation so far. */
export const countCorrections = (turns: TurnNotesBase[]) =>
  turns.reduce((n, t) => n + t.corrections.length, 0)
