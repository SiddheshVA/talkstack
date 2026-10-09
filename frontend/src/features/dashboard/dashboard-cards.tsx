import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BookOpenText, CheckCircle2, Circle, NotebookPen, RotateCw, Target } from 'lucide-react'
import { Link } from 'react-router'
import { dailyWordsApi, dashboardApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { DailyWord } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { MISTAKE_TYPE_LABELS } from '@/lib/mistakes'

const CATEGORY_LABELS: Record<NonNullable<DailyWord['category']>, string> = {
  EVERYDAY: 'Everyday',
  TECH: 'Tech',
  INTERVIEW: 'Interview',
}

/** A dashboard card with a title row, an optional link, and a body that handles loading / error. */
function DataCard({
  title,
  description,
  link,
  children,
}: {
  title: string
  description?: string
  link?: { to: string; label: string }
  children: ReactNode
}) {
  return (
    <Card className="gap-5">
      <div className="flex items-start justify-between gap-3">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        {link && (
          <Button asChild variant="ghost" size="sm" className="-mt-1 -mr-2 shrink-0">
            <Link to={link.to}>
              {link.label} <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      {children}
    </Card>
  )
}

function LoadingRows({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-11" />
      ))}
    </div>
  )
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 text-sm text-muted-foreground" role="alert">
      <p>{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw aria-hidden="true" /> Try again
      </Button>
    </div>
  )
}

function EmptyNote({ icon: Icon, title, text }: { icon: typeof Target; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-surface-muted p-4">
      <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{text}</p>
      </div>
    </div>
  )
}

/** Today's five words (the first visit of the day generates them, which takes a moment). */
export function TodaysWordsCard() {
  const words = useQuery({
    queryKey: queryKeys.dailyWordsToday,
    queryFn: ({ signal }) => dailyWordsApi.today(signal),
    staleTime: 5 * 60_000,
  })
  const list = words.data?.words ?? []
  const learned = list.filter((word) => word.status === 'LEARNED').length

  return (
    <DataCard
      title="Today’s words"
      description={words.data ? `${learned} of ${list.length} learned` : 'Picked for your level'}
      link={{ to: '/app/daily-words', label: 'Practise' }}
    >
      {words.isPending ? (
        <LoadingRows label="Picking today’s words" rows={5} />
      ) : words.isError ? (
        <LoadError message="Today’s words didn’t load." onRetry={() => void words.refetch()} />
      ) : list.length === 0 ? (
        <EmptyNote icon={BookOpenText} title="No words yet" text="Today’s five words will appear here." />
      ) : (
        <ul className="flex flex-col">
          {list.map((word) => {
            const done = word.status === 'LEARNED'
            return (
              <li
                key={word.id}
                className="flex items-start gap-3 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0"
              >
                {done ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal-strong" aria-hidden="true" />
                ) : (
                  <Circle className="mt-0.5 size-5 shrink-0 text-border-strong" aria-hidden="true" />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading font-semibold">{word.word}</span>
                    <span className="sr-only">{done ? '(learned)' : '(to practise)'}</span>
                    {word.category && <Badge>{CATEGORY_LABELS[word.category]}</Badge>}
                  </div>
                  {word.meaning && (
                    <p className="line-clamp-1 text-sm text-muted-foreground">{word.meaning}</p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </DataCard>
  )
}

/** The three mistakes made most often in the last 30 days. */
export function TopMistakesCard() {
  const mistakes = useQuery({
    queryKey: queryKeys.dashboardMistakes,
    queryFn: ({ signal }) => dashboardApi.mistakes(signal),
  })
  const top = (mistakes.data?.topRepeated ?? []).slice(0, 3)

  return (
    <DataCard
      title="Mistakes to fix"
      description="The ones you made most often (last 30 days)"
      link={{ to: '/app/mistakes', label: 'Mistake book' }}
    >
      {mistakes.isPending ? (
        <LoadingRows label="Loading your mistakes" />
      ) : mistakes.isError ? (
        <LoadError message="Your mistakes didn’t load." onRetry={() => void mistakes.refetch()} />
      ) : top.length === 0 ? (
        <EmptyNote
          icon={NotebookPen}
          title="Nothing to fix yet"
          text="Corrections from your practice collect here, most frequent first."
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {top.map((mistake) => (
            <li
              key={`${mistake.type}-${mistake.text}`}
              className="flex items-start justify-between gap-4 rounded-xl border border-border p-3.5"
            >
              <div className="flex min-w-0 flex-col gap-1 text-sm">
                <p>
                  <span className="sr-only">You said: </span>
                  <span className="text-before">{mistake.text}</span>
                </p>
                {mistake.correctedText && (
                  <p className="flex items-start gap-1.5 font-medium">
                    <ArrowRight className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
                    <span>
                      <span className="sr-only">Better: </span>
                      {mistake.correctedText}
                    </span>
                  </p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <Badge>{MISTAKE_TYPE_LABELS[mistake.type]}</Badge>
                {mistake.count > 1 && (
                  <span className="text-data text-xs text-muted-foreground">
                    ×{mistake.count}
                    <span className="sr-only"> times</span>
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </DataCard>
  )
}

/** Recurring weak points from recent tests and sessions, and the most common mistake types. */
export function WeakAreasCard() {
  const weakAreas = useQuery({
    queryKey: queryKeys.dashboardWeakAreas,
    queryFn: ({ signal }) => dashboardApi.weakAreas(signal),
  })
  const weaknesses = (weakAreas.data?.weaknesses ?? []).slice(0, 4)
  const types = weakAreas.data?.topMistakeTypes ?? []
  const maxType = Math.max(1, ...types.map((t) => t.count))

  return (
    <DataCard title="Focus areas" description="From your recent tests and sessions">
      {weakAreas.isPending ? (
        <LoadingRows label="Loading your focus areas" />
      ) : weakAreas.isError ? (
        <LoadError message="Your focus areas didn’t load." onRetry={() => void weakAreas.refetch()} />
      ) : weaknesses.length === 0 && types.length === 0 ? (
        <EmptyNote
          icon={Target}
          title="No focus areas yet"
          text="After a scored conversation or interview, the skills to work on show up here."
        />
      ) : (
        <div className="flex flex-col gap-5">
          {weaknesses.length > 0 && (
            <ul className="flex flex-col gap-2.5 text-sm">
              {weaknesses.map((weakness) => (
                <li key={weakness.text} className="flex items-center gap-2.5">
                  <Target className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">{weakness.text}</span>
                  {weakness.count > 1 && (
                    <span className="text-data text-xs text-muted-foreground">
                      ×{weakness.count}
                      <span className="sr-only"> times</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {types.length > 0 && (
            <div className="flex flex-col gap-2.5">
              <p className="text-xs font-medium text-muted-foreground">Most common mistake types</p>
              <ul className="flex flex-col gap-2">
                {types.map((type) => (
                  <li key={type.type} className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm">
                    <span>{MISTAKE_TYPE_LABELS[type.type]}</span>
                    <span className="h-2 rounded-full bg-surface-sunken" aria-hidden="true">
                      <span
                        className="block h-full rounded-full bg-chart-4"
                        style={{ width: `${(type.count / maxType) * 100}%` }}
                      />
                    </span>
                    <span className="text-data text-xs text-muted-foreground">{type.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </DataCard>
  )
}
