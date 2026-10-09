import { describe, expect, it } from 'vitest'
import type { DashboardSummary } from '@/api/types'
import { todayItems } from './today'

const summary = (
  today: Partial<DashboardSummary['today']>,
  streak: Partial<DashboardSummary['streak']>,
): DashboardSummary =>
  ({
    today: {
      date: '2026-10-09',
      dailyWordsLearned: 0,
      dailyWordsAssigned: 5,
      dailyWordsGoal: 5,
      practiceMinutes: 0,
      ...today,
    },
    streak: { displayStreak: 0, currentStreak: 0, longestStreak: 0, lastActiveDate: null, ...streak },
  }) as DashboardSummary

const texts = (s: DashboardSummary) => todayItems(s).map((item) => item.text)

describe('todayItems', () => {
  it('describes a fresh day for a new user', () => {
    expect(texts(summary({}, {}))).toEqual([
      '5 words to learn today',
      'No practice yet today',
      'Practise today to start a streak',
    ])
  })

  it('warns when a running streak needs practice today', () => {
    expect(
      texts(summary({ dailyWordsLearned: 3 }, { displayStreak: 6, lastActiveDate: '2026-10-08' })),
    ).toEqual(['2 of 5 words left', 'No practice yet today', 'Practise today to keep your 6-day streak'])
  })

  it('marks finished goals as done', () => {
    const items = todayItems(
      summary(
        { dailyWordsLearned: 5, practiceMinutes: 18.4 },
        { displayStreak: 7, lastActiveDate: '2026-10-09' },
      ),
    )
    expect(items.map((item) => item.text)).toEqual([
      'All 5 words learned',
      '18 min practised today',
      '7-day streak is safe today',
    ])
    expect(items.every((item) => item.done)).toBe(true)
  })
})
