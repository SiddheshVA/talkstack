import type { InterviewDifficulty, InterviewMode, InterviewSummary, RoundType } from '@/api/types'

/*
 * Interview setup choices. ROLES mirrors the backend's InterviewRoles (the API rejects other roles with a 400
 * that lists the valid ones): keep the two in step.
 */
export const ROLES = [
  { value: 'Java Backend Developer', hint: 'APIs, databases, Spring' },
  { value: 'Frontend Developer', hint: 'UI, browsers, React' },
  { value: 'Full Stack Developer', hint: 'Front to back' },
  { value: 'SDE-1', hint: 'General software engineering' },
  { value: 'Data Engineer', hint: 'Pipelines, SQL, data models' },
  { value: 'DevOps Engineer', hint: 'CI/CD, cloud, reliability' },
] as const

export const ROUNDS: { value: RoundType; label: string; text: string; tip: string }[] = [
  {
    value: 'HR',
    label: 'HR',
    text: 'You, your teamwork and how you handle challenges.',
    tip: 'Use STAR: the Situation, your Task, the Action you took and the Result.',
  },
  {
    value: 'TECHNICAL',
    label: 'Technical',
    text: 'Concepts and how things work for your role. No live coding.',
    tip: 'Explain the idea simply first, then add one concrete example from your work.',
  },
  {
    value: 'PROJECT',
    label: 'Project',
    text: 'A deep dive into one project: your role, decisions and results.',
    tip: 'Give the context, your part in it, a decision you made and what came out of it.',
  },
]

export const DIFFICULTIES: { value: InterviewDifficulty; label: string; text: string }[] = [
  { value: 'FRESHER', label: 'Fresher', text: 'New graduate' },
  { value: 'JUNIOR', label: 'Junior', text: '1-2 years' },
  { value: 'MID', label: 'Mid', text: '3-5 years' },
]

export const MODES: { value: InterviewMode; label: string; text: string }[] = [
  { value: 'PRACTICE', label: 'Practice', text: 'Feedback after every answer' },
  { value: 'MOCK', label: 'Mock', text: 'Feedback at the end, like a real interview' },
]

export const ROUND_LABELS: Record<RoundType, string> = {
  HR: 'HR round',
  TECHNICAL: 'Technical round',
  PROJECT: 'Project round',
}
export const DIFFICULTY_LABELS: Record<InterviewDifficulty, string> = {
  FRESHER: 'Fresher',
  JUNIOR: 'Junior',
  MID: 'Mid-level',
}

/** The API's limits (docs/API.md). */
export const MIN_QUESTIONS = 3
export const MAX_QUESTIONS = 8
export const DEFAULT_QUESTIONS = 5
export const MAX_ANSWER = 2000
export const MAX_PROJECT_CONTEXT = 1000
/** The optional answer timer. */
export const ANSWER_SECONDS = 120

export interface InterviewSetup {
  role: string
  roundType: RoundType
  difficulty: InterviewDifficulty
  mode: InterviewMode
  questionCount: number
  projectContext: string
}

export const DEFAULT_SETUP: InterviewSetup = {
  role: 'Java Backend Developer',
  roundType: 'TECHNICAL',
  difficulty: 'JUNIOR',
  mode: 'PRACTICE',
  questionCount: DEFAULT_QUESTIONS,
  projectContext: '',
}

const SETUP_KEY = 'talkstack.interviewSetup'
const TIMER_KEY = 'talkstack.answerTimer'

/** The last setup the user started an interview with (per browser). */
export function loadSetup(): InterviewSetup {
  try {
    const stored = JSON.parse(localStorage.getItem(SETUP_KEY) ?? 'null') as Partial<InterviewSetup> | null
    if (!stored) return DEFAULT_SETUP
    const setup = { ...DEFAULT_SETUP, ...stored }
    const valid =
      ROLES.some((r) => r.value === setup.role) &&
      ROUNDS.some((r) => r.value === setup.roundType) &&
      DIFFICULTIES.some((d) => d.value === setup.difficulty) &&
      MODES.some((m) => m.value === setup.mode) &&
      setup.questionCount >= MIN_QUESTIONS &&
      setup.questionCount <= MAX_QUESTIONS
    return valid ? setup : DEFAULT_SETUP
  } catch {
    return DEFAULT_SETUP
  }
}

export function saveSetup(setup: InterviewSetup) {
  try {
    localStorage.setItem(SETUP_KEY, JSON.stringify(setup))
  } catch {
    // Not remembered when storage is blocked
  }
}

export function loadAnswerTimer() {
  try {
    return localStorage.getItem(TIMER_KEY) === '1'
  } catch {
    return false
  }
}

export function saveAnswerTimer(on: boolean) {
  try {
    localStorage.setItem(TIMER_KEY, on ? '1' : '0')
  } catch {
    // Not remembered
  }
}

/** The interview header line: round · level · mode. */
export function interviewSubtitle(session: Pick<InterviewSummary, 'roundType' | 'difficulty' | 'mode'>) {
  return `${ROUND_LABELS[session.roundType]} · ${DIFFICULTY_LABELS[session.difficulty]} · ${
    session.mode === 'MOCK' ? 'Mock' : 'Practice'
  }`
}
