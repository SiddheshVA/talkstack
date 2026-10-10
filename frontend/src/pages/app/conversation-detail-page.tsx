import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, RotateCw } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { conversationApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { conversationReducer, initialState } from '@/features/conversation/conversation-machine'
import { CorrectionsPanel } from '@/features/conversation/corrections-panel'
import { Transcript } from '@/features/conversation/transcript'
import { formatDate, formatDuration } from '@/lib/dates'

/** A past conversation, read-only: transcript with its corrections, and the scores. */
export function ConversationDetailPage() {
  const id = Number(useParams().sessionId)
  const [highlighted, setHighlighted] = useState<string | null>(null)
  const detail = useQuery({
    queryKey: queryKeys.conversation(id),
    queryFn: ({ signal }) => conversationApi.get(id, signal),
    enabled: Number.isFinite(id),
  })

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-3 w-fit">
      <Link to="/app/conversation">
        <ArrowLeft aria-hidden="true" /> All conversations
      </Link>
    </Button>
  )

  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading the conversation">
        {back}
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    )
  }
  if (detail.isError) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState
          icon={RotateCw}
          title="This conversation didn’t load"
          description={detail.error.message}
          action={<Button onClick={() => void detail.refetch()}>Try again</Button>}
        />
      </div>
    )
  }

  // The same rebuilding as after a refresh: messages, turns and their corrections
  const state = conversationReducer(initialState(0, ''), { type: 'restored', detail: detail.data })
  const { session } = detail.data
  const scores = [
    ['Fluency', session.fluencyScore],
    ['Grammar', session.grammarScore],
    ['Vocabulary', session.vocabularyScore],
  ] as const

  return (
    <div className="flex flex-col gap-5">
      {back}
      <header className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold sm:text-3xl">{session.topic}</h1>
          <p className="text-data text-sm text-muted-foreground">
            {formatDate(session.startedAt)}
            {formatDuration(session.durationSeconds) &&
              ` · ${formatDuration(session.durationSeconds)}`} · {session.userMessageCount}{' '}
            {session.userMessageCount === 1 ? 'turn' : 'turns'}
          </p>
        </div>
        {session.fluencyScore !== null ? (
          <dl className="flex gap-6">
            {scores.map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-data text-xl font-semibold">
                  {value === null ? '—' : Math.round(value)}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <Badge>{session.ended ? 'Not scored' : 'Still open'}</Badge>
        )}
      </header>

      {session.summary && (
        <p className="rounded-2xl bg-surface-muted px-5 py-4 leading-relaxed">{session.summary}</p>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <Transcript
            messages={state.messages}
            turns={state.turns}
            highlighted={highlighted}
            onSelectCorrection={setHighlighted}
          />
        </div>
        <aside
          aria-label="Corrections"
          className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:self-start"
        >
          <h2 className="font-heading text-lg font-semibold">Corrections</h2>
          <CorrectionsPanel turns={state.turns} highlighted={highlighted} />
        </aside>
      </div>
    </div>
  )
}
