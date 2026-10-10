import type {
  AnswerEvaluation,
  InterviewAnswer,
  InterviewDetail,
  InterviewDifficulty,
  InterviewMode,
  InterviewStart,
  RoundType,
} from '@/api/types'
import {
  confirmPending,
  coreReducer,
  matchCorrections,
  type ChatMessage,
  type CoreAction,
  type CorePhase,
  type TurnCore,
  type TurnNotesBase,
} from '@/features/practice/turn-core'

/*
 * An interview on top of the shared turn flow (features/practice/turn-core.ts). Two phases of its own:
 *   feedback  PRACTICE mode, after an answer: the evaluation is shown; "Next question" continues
 *   closing   the last main question was answered: the interviewer's closing remark, then scoring
 * The server decides progress (main questions answered, follow-ups); this reducer only mirrors it.
 */

export type InterviewPhase = CorePhase | 'feedback' | 'closing'

/** One answer and what the interviewer made of it (PRACTICE: right away; MOCK: only in the results). */
export interface AnswerNotes extends TurnNotesBase {
  question: string
  isFollowUp: boolean
  evaluation: AnswerEvaluation | null
  fillerWords: string[]
}

export interface InterviewState extends TurnCore<InterviewPhase> {
  sessionId: number
  role: string
  roundType: RoundType
  difficulty: InterviewDifficulty
  mode: InterviewMode
  questionCount: number
  mainAnswered: number
  /** The question on screen is a follow-up to the last main question. */
  isFollowUp: boolean
  currentQuestion: string
  /** Every main question is answered: the current "question" is the closing remark. */
  complete: boolean
  /** Oldest first. */
  answers: AnswerNotes[]
}

export type InterviewAction =
  | CoreAction
  | { type: 'started'; start: InterviewStart; speak: boolean }
  | { type: 'restored'; detail: InterviewDetail }
  | { type: 'sendSucceeded'; response: InterviewAnswer; speak: boolean }
  | { type: 'continued'; speak: boolean }

export function initialInterview(): InterviewState {
  return {
    sessionId: 0,
    role: '',
    roundType: 'TECHNICAL',
    difficulty: 'JUNIOR',
    mode: 'PRACTICE',
    questionCount: 0,
    mainAnswered: 0,
    isFollowUp: false,
    currentQuestion: '',
    complete: false,
    answers: [],
    phase: 'idle',
    messages: [],
    draft: '',
    error: null,
    highlighted: null,
  }
}

/** Answers are only taken while a question is waiting (not during feedback, the closing remark or scoring). */
const canAnswer = (state: InterviewState) =>
  !state.complete && state.phase !== 'feedback' && state.phase !== 'closing'

export function interviewReducer(state: InterviewState, action: InterviewAction): InterviewState {
  switch (action.type) {
    case 'started': {
      const { start } = action
      return {
        ...initialInterview(),
        sessionId: start.sessionId,
        role: start.role,
        roundType: start.roundType,
        difficulty: start.difficulty,
        mode: start.mode,
        questionCount: start.questionCount,
        currentQuestion: start.firstQuestion,
        messages: [
          { id: 'ai-greeting', sender: 'AI', text: start.greeting },
          { id: 'ai-0', sender: 'AI', text: start.firstQuestion },
        ],
        phase: action.speak ? 'ai-speaking' : 'idle',
      }
    }

    case 'restored':
      return restore(action.detail)

    case 'sendSucceeded': {
      const turn = state.answers.length + 1
      const { pending, messages } = confirmPending(state.messages, turn)
      if (!pending) return state
      const { response } = action
      const evaluation = response.evaluation ?? null
      const next: ChatMessage = {
        id: `ai-${turn}`,
        sender: 'AI',
        text: response.nextQuestion,
        ...(response.isFollowUp && !response.interviewComplete ? { badge: 'Follow-up' } : {}),
      }
      return {
        ...state,
        phase: response.interviewComplete
          ? 'closing'
          : state.mode === 'PRACTICE' && evaluation
            ? 'feedback'
            : action.speak
              ? 'ai-speaking'
              : 'idle',
        messages: [...messages, next],
        answers: [
          ...state.answers,
          {
            turn,
            messageId: pending.id,
            question: state.currentQuestion,
            isFollowUp: state.isFollowUp,
            evaluation,
            corrections: response.corrections ?? [],
            fillerWords: response.fillerWords ?? [],
          },
        ],
        mainAnswered: response.mainQuestionsAnswered,
        questionCount: response.questionCount,
        isFollowUp: response.isFollowUp,
        currentQuestion: response.nextQuestion,
        complete: response.interviewComplete,
      }
    }

    case 'continued':
      return state.phase === 'feedback' ? { ...state, phase: action.speak ? 'ai-speaking' : 'idle' } : state

    default:
      return coreReducer(state, action, { canSend: canAnswer })
  }
}

/** "Question 2 of 5": a follow-up belongs to the main question just answered. */
export function questionNumber(state: Pick<InterviewState, 'mainAnswered' | 'isFollowUp' | 'questionCount'>) {
  return Math.min(state.questionCount, state.isFollowUp ? state.mainAnswered : state.mainAnswered + 1)
}

/** Rebuilds the state after a refresh from GET /api/interviews/{id}. */
function restore(detail: InterviewDetail): InterviewState {
  const { session } = detail
  let turn = 0
  const messages: ChatMessage[] = detail.messages.map((m, i) =>
    m.sender === 'USER'
      ? { id: `user-${i}`, sender: 'USER', text: m.text, turn: ++turn }
      : { id: `ai-${i}`, sender: 'AI', text: m.text },
  )
  const userMessages = messages.filter((m) => m.sender === 'USER')
  const corrections = matchCorrections(messages, detail.corrections ?? [])
  // The question each answer replied to: the AI message just before it
  const questionBefore = (id: string) => {
    const index = messages.findIndex((m) => m.id === id)
    return [...messages.slice(0, index)].reverse().find((m) => m.sender === 'AI')?.text ?? ''
  }
  const answers: AnswerNotes[] = userMessages.map((m, i) => ({
    turn: m.turn!,
    messageId: m.id,
    question: detail.answers?.[i]?.question ?? questionBefore(m.id),
    isFollowUp: detail.answers?.[i]?.isFollowUp ?? false,
    evaluation: detail.answers?.[i]?.evaluation ?? null,
    corrections: corrections[i] ?? [],
    fillerWords: [],
  }))
  const complete = session.mainQuestionsAnswered >= session.questionCount
  return {
    ...initialInterview(),
    sessionId: session.sessionId,
    role: session.role,
    roundType: session.roundType,
    difficulty: session.difficulty,
    mode: session.mode,
    questionCount: session.questionCount,
    mainAnswered: session.mainQuestionsAnswered,
    currentQuestion: [...messages].reverse().find((m) => m.sender === 'AI')?.text ?? '',
    complete,
    answers,
    messages,
    phase: complete ? 'closing' : 'idle',
  }
}
