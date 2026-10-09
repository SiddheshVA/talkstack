import type { WordCategory } from '@/api/types'

export const CATEGORY_LABELS: Record<WordCategory, string> = {
  EVERYDAY: 'Everyday',
  TECH: 'Tech',
  INTERVIEW: 'Interview',
}

/** The API's rules for a practice sentence (WordPracticeRequest): at least 5 words, at most 300 characters. */
export const MIN_SENTENCE_WORDS = 5
export const MAX_SENTENCE_CHARS = 300

/** Words as the backend counts them: runs of non-space characters. */
export function countWords(text: string) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/).length : 0
}
