import type { MistakeType } from '@/api/types'

export const MISTAKE_TYPE_LABELS: Record<MistakeType, string> = {
  GRAMMAR: 'Grammar',
  WORD_CHOICE: 'Word choice',
  PRONUNCIATION: 'Pronunciation',
  FILLER: 'Filler words',
}
