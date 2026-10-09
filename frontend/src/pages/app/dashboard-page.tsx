import { useQuery } from '@tanstack/react-query'
import { BookOpenText, Clock, CloudOff, Flame, LineChart, MessagesSquare } from 'lucide-react'
import { dashboardApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { Button } from '@/components/ui/button'
import { LevelBadge } from '@/components/shared/level-badge'
import { LEVEL_NAMES } from '@/api/types'
import { PageHeader } from '@/components/shared/page-header'
import { ProgressRing } from '@/components/shared/progress-ring'
import { StatTile } from '@/components/shared/stat-tile'

function greeting() {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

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
  const firstName = data.name.split(' ')[0] ?? data.name
  const progress = data.levelProgress

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        description="Here’s where your English stands today."
      />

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
          label="Words today"
          value={`${data.today.dailyWordsLearned}/${data.today.dailyWordsGoal}`}
          icon={BookOpenText}
          tone="teal"
          hint={`${data.totals.wordsLearned} learned in total`}
        />
        <StatTile
          label="This week"
          value={Math.round(data.thisWeek.practiceMinutes)}
          unit="min"
          icon={Clock}
          hint={`${data.thisWeek.sessions} sessions`}
        />
        <StatTile
          label="All sessions"
          value={data.totals.sessions}
          icon={MessagesSquare}
          hint={`${data.totals.interviewsCompleted} interviews completed`}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card className="items-center text-center">
          <CardHeader className="items-center">
            <CardTitle>Level progress</CardTitle>
            <CardDescription>
              {progress?.nextLevel
                ? `${progress.pointsToNextLevel} points to ${progress.nextLevel}`
                : data.currentLevel
                  ? 'Top level reached'
                  : ''}
            </CardDescription>
          </CardHeader>
          <ProgressRing
            value={progress?.progressPercent ?? 0}
            size={136}
            strokeWidth={10}
            tone="teal"
            label={progress?.nextLevel ? `Progress to ${progress.nextLevel}` : 'Level progress'}
          >
            <div className="flex flex-col items-center gap-1">
              <LevelBadge level={data.currentLevel} />
              <span className="text-data text-sm text-muted-foreground">
                {Math.round(progress?.progressPercent ?? 0)}%
              </span>
            </div>
          </ProgressRing>
          <p className="text-sm text-muted-foreground">
            {data.currentLevel ? LEVEL_NAMES[data.currentLevel] : 'No level yet'}
          </p>
        </Card>

        <EmptyState
          icon={LineChart}
          title="Your progress chart starts here"
          description="Fluency, grammar and vocabulary scores appear after your first conversation or interview."
          className="h-full"
        />
      </div>
    </>
  )
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dashboard">
      <Skeleton className="mb-3 h-10 w-72" />
      <Skeleton className="mb-8 h-5 w-96 max-w-full" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  )
}
