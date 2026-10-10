import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { BriefcaseBusiness, ChevronLeft, ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { interviewApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { RoundType } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { ROLES, ROUND_LABELS, ROUNDS } from './options'

const PAGE_SIZE = 10
const SELECT =
  'h-10 rounded-xl border border-input bg-surface px-3 text-sm text-foreground shadow-xs hover:border-foreground/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none'

/** Past interviews, newest first, filtered by role and round; each opens its full review. */
export function InterviewHistory() {
  const [role, setRole] = useState('')
  const [roundType, setRoundType] = useState<RoundType | ''>('')
  const [page, setPage] = useState(0)
  const list = useQuery({
    queryKey: queryKeys.interviews(role, roundType, page),
    queryFn: ({ signal }) =>
      interviewApi.list(
        { role: role || undefined, roundType: roundType || undefined, page, size: PAGE_SIZE },
        signal,
      ),
    placeholderData: keepPreviousData,
  })
  const items = list.data?.content ?? []
  const totalPages = list.data?.totalPages ?? 0
  const filtered = role !== '' || roundType !== ''

  return (
    <section aria-labelledby="past-interviews" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="past-interviews" className="text-xl font-semibold">
          Past interviews
        </h2>
        <div className="flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="filter-role">
            Role
          </label>
          <select
            id="filter-role"
            className={SELECT}
            value={role}
            onChange={(event) => {
              setRole(event.target.value)
              setPage(0)
            }}
          >
            <option value="">All roles</option>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.value}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="filter-round">
            Round
          </label>
          <select
            id="filter-round"
            className={SELECT}
            value={roundType}
            onChange={(event) => {
              setRoundType(event.target.value as RoundType | '')
              setPage(0)
            }}
          >
            <option value="">All rounds</option>
            {ROUNDS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {list.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading past interviews">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : list.isError ? (
        <p className="text-sm text-muted-foreground">Past interviews didn’t load. Try again in a moment.</p>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border-strong px-5 py-6 text-sm text-muted-foreground">
          <BriefcaseBusiness className="size-5 shrink-0" aria-hidden="true" />
          {filtered
            ? 'No interviews match these filters yet.'
            : 'Your interviews will be listed here, with every answer and its feedback.'}
        </div>
      ) : (
        <ul className={cn('flex flex-col gap-2.5', list.isPlaceholderData && 'opacity-60')}>
          {items.map((item) => (
            <li key={item.sessionId}>
              <Link
                to={`/app/interview/${item.sessionId}`}
                className="flex items-center gap-4 rounded-2xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-border-strong hover:bg-surface-muted/50 sm:px-5"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-medium">{item.role}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span className="text-data">{formatDate(item.startedAt)}</span>
                    <span aria-hidden="true">·</span>
                    {ROUND_LABELS[item.roundType]}
                    <span aria-hidden="true">·</span>
                    {item.mode === 'MOCK' ? 'Mock' : 'Practice'}
                  </span>
                </div>
                {item.contentScore !== null ? (
                  <span className="flex flex-col items-end">
                    <span className="text-data text-lg font-semibold">{Math.round(item.contentScore)}</span>
                    <span className="text-[11px] text-muted-foreground">of 100</span>
                  </span>
                ) : (
                  <Badge>{item.ended ? 'Not scored' : 'Open'}</Badge>
                )}
                <ChevronRight className="size-4 shrink-0 text-subtle-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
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
    </section>
  )
}
