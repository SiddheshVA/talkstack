import type { CefrLevel } from '@/api/types'

/*
 * Suggested topics per level. A copy of the backend's ConversationTopics (not exposed by the API): keep the two
 * in step. "Surprise me" lets the server pick from its own list.
 */
const BASIC = [
  'Your typical working day',
  'Your favourite programming language and why',
  'Your hobbies and weekend plans',
  'Your team and your role in it',
  'Working from home or from the office',
  'A tool or app you use every day',
  'Food and lunch breaks at work',
  'Learning a new skill',
]

const INTERMEDIATE = [
  'A bug that was hard to find',
  'Code reviews: what makes them useful',
  'Working from home vs. the office',
  'A project you are proud of',
  'How you keep learning new technologies',
  'Travel and holidays',
  'Meetings: which ones are useful and which are not',
  'Explaining a technical idea to a non-technical person',
]

const ADVANCED = [
  'Technical debt: when to pay it down',
  'Will AI change how software engineers work?',
  'Monolith vs. microservices trade-offs',
  'Handling disagreement in a technical discussion',
  'What makes a good engineering culture',
  'Remote work and team communication',
  'Balancing speed and quality under deadlines',
  'Mentoring junior developers',
]

export function topicsForLevel(level: CefrLevel | null | undefined): string[] {
  if (level === 'A1' || level === 'A2') return BASIC
  if (level === 'C1' || level === 'C2') return ADVANCED
  return INTERMEDIATE
}

/** The API's limits (docs/API.md). */
export const MAX_TOPIC = 100
export const MAX_MESSAGE = 1000
export const MAX_USER_MESSAGES = 30
