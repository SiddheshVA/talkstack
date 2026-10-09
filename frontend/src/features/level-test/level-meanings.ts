import type { CefrLevel } from '@/api/types'

/** What each CEFR level means at work, in plain words (shown on the results screen). */
export const LEVEL_MEANINGS: Record<CefrLevel, string> = {
  A1: 'You can use simple phrases about yourself and everyday things, speaking slowly and with some help.',
  A2: 'You can talk about familiar topics and routine tasks in short, simple sentences.',
  B1: 'You can explain your work and experiences and get your point across, though some mistakes still show.',
  B2: 'You can discuss technical topics with colleagues fluently and argue your view clearly.',
  C1: 'You express yourself fluently and precisely, even on complex topics, with only rare slips.',
  C2: 'You speak with near-native ease and choose exactly the right words for the moment.',
}
