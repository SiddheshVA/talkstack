import { BookOpenText, Flame, Timer } from 'lucide-react'
import type { DashboardSummary } from '@/api/types'

export interface TodayItem {
  icon: typeof Flame
  text: string
  done: boolean
}

/** What is left today, in plain words. */
export function todayItems(summary: DashboardSummary): TodayItem[] {
  const { today, streak } = summary
  const wordsLeft = Math.max(0, today.dailyWordsGoal - today.dailyWordsLearned)
  const minutes = Math.round(today.practiceMinutes)
  const activeToday = streak.lastActiveDate === today.date
  return [
    {
      icon: BookOpenText,
      text:
        wordsLeft === 0
          ? `All ${today.dailyWordsGoal} words learned`
          : today.dailyWordsLearned === 0
            ? `${today.dailyWordsGoal} words to learn today`
            : `${wordsLeft} of ${today.dailyWordsGoal} words left`,
      done: wordsLeft === 0,
    },
    {
      icon: Timer,
      text: minutes > 0 ? `${minutes} min practised today` : 'No practice yet today',
      done: minutes > 0,
    },
    {
      icon: Flame,
      text: activeToday
        ? `${streak.displayStreak}-day streak is safe today`
        : streak.displayStreak > 0
          ? `Practise today to keep your ${streak.displayStreak}-day streak`
          : 'Practise today to start a streak',
      done: activeToday,
    },
  ]
}
