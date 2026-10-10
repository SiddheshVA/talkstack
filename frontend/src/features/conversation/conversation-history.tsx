import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, ChevronRight as Open, MessagesSquare } from 'lucide-react'
import { Link } from 'react-router'
import { conversationApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatDuration } from '@/lib/dates'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 10

/** Past conversations, newest first; each opens its transcript. */
export function ConversationHistory() {
  const [page, setPage] = useState(0)
  const list = useQuery({
    queryKey: queryKeys.conversations(page),
    queryFn: ({ signal }) => conversationApi.list(page, PAGE_SIZE, signal),
    placeholderData: keepPreviousData,
  })
  const items = list.data?.content ?? []
  const totalPages = list.data?.totalPages ?? 0

  return (
    <section aria-labelledby="past-conversations" className="flex flex-col gap-4">
      <h2 id="past-conversations" className="text-xl font-semibold">
        Past conversations
      </h2>
      {list.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading past conversations">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      ) : list.isError ? (
        <p className="text-sm text-muted-foreground">
          Past conversations didn’t load. Try again in a moment.
        </p>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border-strong px-5 py-6 text-sm text-muted-foreground">
          <MessagesSquare className="size-5 shrink-0" aria-hidden="true" />
          Your conversations will be listed here, with their transcripts and corrections.
        </div>
      ) : (
        <ul className={cn('flex flex-col gap-2.5', list.isPlaceholderData && 'opacity-60')}>
          {items.map((item) => {
            const scored = item.fluencyScore !== null
            return (
              <li key={item.sessionId}>
                <Link
                  to={`/app/conversation/${item.sessionId}`}
                  className="flex items-center gap-4 rounded-2xl border border-border bg-surface px-4 py-3.5 transition-colors hover:border-border-strong hover:bg-surface-muted/50 sm:px-5"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate font-medium">{item.topic}</span>
                    <span className="text-data text-xs text-muted-foreground">
                      {formatDate(item.startedAt)}
                      {formatDuration(item.durationSeconds) && ` · ${formatDuration(item.durationSeconds)}`}
                    </span>
                  </div>
                  {scored ? (
                    <span className="hidden text-xs text-muted-foreground sm:block">
                      Fluency <Score value={item.fluencyScore} /> · Grammar{' '}
                      <Score value={item.grammarScore} /> · Vocabulary <Score value={item.vocabularyScore} />
                    </span>
                  ) : (
                    <Badge>{item.ended ? 'Not scored' : 'Open'}</Badge>
                  )}
                  {scored && (
                    <span className="text-data text-sm font-semibold sm:hidden" aria-label="Fluency score">
                      {Math.round(item.fluencyScore!)}
                    </span>
                  )}
                  <Open className="size-4 shrink-0 text-subtle-foreground" aria-hidden="true" />
                </Link>
              </li>
            )
          })}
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

function Score({ value }: { value: number | null }) {
  return <span className="text-data text-foreground">{value === null ? '—' : Math.round(value)}</span>
}
