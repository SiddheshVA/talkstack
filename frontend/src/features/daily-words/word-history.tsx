import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { BookOpenText, CheckCircle2, ChevronLeft, ChevronRight, RotateCw, Search } from 'lucide-react'
import { dailyWordsApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { DailyWord, WordStatus } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { LevelBadge } from '@/components/shared/level-badge'
import { relativeDay } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { CATEGORY_LABELS } from '@/lib/words'

const PAGE_SIZE = 20

type Filter = 'ALL' | WordStatus
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'LEARNED', label: 'Learned' },
  { value: 'PENDING', label: 'To practise' },
]

/** Every word the user has been given, newest first, with filters and a search over the loaded page. */
export function WordHistory({ onShowToday }: { onShowToday: () => void }) {
  const [filter, setFilter] = useState<Filter>('ALL')
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')

  const history = useQuery({
    queryKey: queryKeys.dailyWordsHistory(filter, page),
    queryFn: ({ signal }) =>
      dailyWordsApi.history({ status: filter === 'ALL' ? undefined : filter, page, size: PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  })

  const words = history.data?.content ?? []
  const query = search.trim().toLowerCase()
  const shown = query
    ? words.filter((w) =>
        [w.word, w.meaning, w.userSentence].some((text) => text?.toLowerCase().includes(query)),
      )
    : words
  const totalPages = history.data?.totalPages ?? 0
  const neverHadWords = filter === 'ALL' && history.data?.totalElements === 0

  if (history.isPending) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your words">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
    )
  }

  if (history.isError) {
    return (
      <EmptyState
        icon={RotateCw}
        title="Your words didn’t load"
        description={history.error.message}
        action={<Button onClick={() => void history.refetch()}>Try again</Button>}
      />
    )
  }

  if (neverHadWords) {
    return (
      <EmptyState
        icon={BookOpenText}
        title="Your word collection starts today"
        description="Every word you get lands here, with the sentence you learned it in."
        action={<Button onClick={onShowToday}>See today’s words</Button>}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Show"
          className="inline-flex w-fit gap-1 rounded-xl bg-surface-muted p-1"
        >
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => {
                setFilter(option.value)
                setPage(0)
              }}
              className={cn(
                'h-9 rounded-lg px-3.5 text-sm font-medium transition-colors',
                filter === option.value
                  ? 'bg-surface text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search this page"
            aria-label="Search words on this page"
            className="pl-10"
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border-strong px-6 py-10 text-center text-sm text-muted-foreground">
          {query
            ? `No words on this page match “${search.trim()}”.`
            : filter === 'LEARNED'
              ? 'No learned words yet. Practise one of today’s words to start your collection.'
              : 'Nothing left to practise. Nice.'}
        </p>
      ) : (
        <div className={cn('flex flex-col gap-6', history.isPlaceholderData && 'opacity-60')}>
          {groupByDay(shown).map(([day, dayWords]) => (
            <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-3">
              <h3 id={`day-${day}`} className="text-sm font-semibold text-muted-foreground">
                {relativeDay(day)}
              </h3>
              <ul className="flex flex-col gap-3">
                {dayWords.map((word) => (
                  <li
                    key={word.id}
                    className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span className="font-heading text-lg font-semibold">{word.word}</span>
                      {word.level && <LevelBadge level={word.level} size="sm" />}
                      {word.category && <Badge variant="outline">{CATEGORY_LABELS[word.category]}</Badge>}
                      <span className="sm:ml-auto">
                        {word.status === 'LEARNED' ? (
                          <Badge variant="success">
                            <CheckCircle2 aria-hidden="true" /> Learned
                          </Badge>
                        ) : (
                          <Badge>To practise</Badge>
                        )}
                      </span>
                    </div>
                    {word.meaning && <p className="text-sm text-muted-foreground">{word.meaning}</p>}
                    {word.userSentence && (
                      <p className="rounded-xl bg-teal-soft px-3.5 py-2.5 text-sm">
                        <span className="sr-only">Your sentence: </span>“{word.userSentence}”
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 pt-2">
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft aria-hidden="true" /> Newer
          </Button>
          <span className="text-data text-sm text-muted-foreground">
            Page {page + 1} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            Older <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  )
}

/** Words grouped by the day they were given, keeping the newest-first order. */
function groupByDay(words: DailyWord[]): [string, DailyWord[]][] {
  const groups = new Map<string, DailyWord[]>()
  for (const word of words) groups.set(word.assignedDate, [...(groups.get(word.assignedDate) ?? []), word])
  return [...groups]
}
