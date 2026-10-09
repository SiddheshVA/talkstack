import { useQuery } from '@tanstack/react-query'
import { BookOpenText, Clock, CloudOff, Flame, Gauge, MessagesSquare } from 'lucide-react'
import { Link } from 'react-router'
import { dashboardApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { DashboardSummary } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { LevelBadge } from '@/components/shared/level-badge'
import { ProgressRing } from '@/components/shared/progress-ring'
import { StatTile } from '@/components/shared/stat-tile'
import { TodaysWordsCard, TopMistakesCard, WeakAreasCard } from '@/features/dashboard/dashboard-cards'
import { TodayHero } from '@/features/dashboard/today-hero'

export function DashboardPage() {
  const summary = useQuery({
    queryKey: queryKeys.dashboardSummary,
    queryFn: ({ signal }) => dashboardApi.summary(signal),
  })

  if (summary.isPending) return <DashboardSkeleton />
  if (summary.isError) {
    return (
      <EmptyState
        icon={CloudOff}
        title="Your dashboard didn’t load"
        description={summary.error.message}
        action={<Button onClick={() => void summary.refetch()}>Try again</Button>}
      />
    )
  }

  const data = summary.data
  return (
    <div className="flex flex-col gap-6">
      <TodayHero summary={data} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatTile
          label="Streak"
          value={data.streak.displayStreak}
          unit={data.streak.displayStreak === 1 ? 'day' : 'days'}
          icon={Flame}
          tone="amber"
          hint={`Longest: ${data.streak.longestStreak}`}
        />
        <StatTile
          label="This week"
          value={Math.round(data.thisWeek.practiceMinutes)}
          unit="min"
          icon={Clock}
          hint={`${data.thisWeek.sessions} ${data.thisWeek.sessions === 1 ? 'session' : 'sessions'}`}
        />
        <StatTile
          label="Words"
          value={data.totals.wordsLearned}
          icon={BookOpenText}
          tone="teal"
          hint="Learned in total"
        />
        <StatTile
          label="Sessions"
          value={data.totals.sessions}
          icon={MessagesSquare}
          hint={`${data.totals.interviewsCompleted} ${data.totals.interviewsCompleted === 1 ? 'interview' : 'interviews'}`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <TodaysWordsCard />
        </div>
        <LevelProgressCard summary={data} />
        <div className="lg:col-span-2">
          <TopMistakesCard />
        </div>
        <WeakAreasCard />
      </div>
    </div>
  )
}

function LevelProgressCard({ summary }: { summary: DashboardSummary }) {
  const progress = summary.levelProgress
  const percent = Math.round(progress?.progressPercent ?? 0)
  return (
    <Card className="gap-5">
      <CardHeader>
        <CardTitle>Level progress</CardTitle>
        <CardDescription>
          {progress?.nextLevel
            ? `${Math.ceil(progress.pointsToNextLevel ?? 0)} points to ${progress.nextLevel} · based on ${progress.basedOnScores} ${progress.basedOnScores === 1 ? 'result' : 'results'}`
            : summary.currentLevel
              ? 'Top level reached'
              : 'Take the level test to begin'}
        </CardDescription>
      </CardHeader>
      <div className="flex justify-center">
        <ProgressRing
          value={percent}
          size={136}
          strokeWidth={10}
          tone="teal"
          label={progress?.nextLevel ? `Progress to ${progress.nextLevel}` : 'Level progress'}
        >
          <div className="flex flex-col items-center gap-1">
            <LevelBadge level={summary.currentLevel} />
            <span className="text-data text-sm text-muted-foreground">{percent}%</span>
          </div>
        </ProgressRing>
      </div>
      {summary.latestAssessment && (
        <dl className="flex flex-col gap-2.5 border-t border-border pt-4">
          {(
            [
              ['Fluency', summary.latestAssessment.fluencyScore],
              ['Grammar', summary.latestAssessment.grammarScore],
              ['Vocabulary', summary.latestAssessment.vocabularyScore],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="grid grid-cols-[6rem_1fr_2rem] items-center gap-3 text-sm">
              <dt>{label}</dt>
              <dd className="h-2 rounded-full bg-surface-sunken" aria-hidden="true">
                <span className="block h-full rounded-full bg-teal" style={{ width: `${value ?? 0}%` }} />
              </dd>
              <dd className="text-data text-right text-muted-foreground">
                {value === null ? '—' : Math.round(value)}
              </dd>
            </div>
          ))}
          <p className="text-xs text-subtle-foreground">From your latest level test</p>
        </dl>
      )}
      {summary.levelRecheckDue && (
        <div className="flex flex-col items-center gap-2 text-center">
          <Badge variant="coral">Weekly check due</Badge>
          <Button asChild variant="outline" size="sm">
            <Link to="/app/level-test">
              <Gauge aria-hidden="true" /> Check my level
            </Link>
          </Button>
        </div>
      )}
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading your dashboard">
      <Skeleton className="h-56 rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  )
}
