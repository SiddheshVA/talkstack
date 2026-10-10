import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BookOpenText, Mic, Shuffle } from 'lucide-react'
import { conversationApi, dailyWordsApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { CefrLevel } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormError } from '@/components/shared/form-error'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'
import { MAX_TOPIC } from './topics'

interface ConversationStartProps {
  level: CefrLevel | null
  starting: boolean
  error: string | null
  /** No topic: the server picks one for the level. */
  onStart: (topic?: string) => void
}

const SURPRISE = '__surprise__'

export function ConversationStart({ level, starting, error, onStart }: ConversationStartProps) {
  const [choice, setChoice] = useState<string>(SURPRISE)
  const [custom, setCustom] = useState('')
  // The server's list for this level ("Surprise me" picks from the same list)
  const topicsQuery = useQuery({
    queryKey: queryKeys.conversationTopics(level),
    queryFn: ({ signal }) => conversationApi.topics(level, signal),
    staleTime: Infinity,
  })
  const topics = topicsQuery.data?.topics ?? []

  const words = useQuery({
    queryKey: queryKeys.dailyWordsToday,
    queryFn: ({ signal }) => dailyWordsApi.today(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const pendingWords = (words.data?.words ?? []).filter((w) => w.status === 'PENDING')

  const customTopic = custom.trim()
  const topic = choice === 'custom' ? customTopic : choice === SURPRISE ? undefined : choice
  const canStart = choice !== 'custom' || customTopic.length > 0

  return (
    <section
      aria-labelledby="conversation-title"
      className="flex flex-col gap-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-2">
        <h1 id="conversation-title" className="text-3xl font-semibold sm:text-4xl">
          Let’s talk
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          A relaxed conversation with a patient coach. Speak or type; you’ll get gentle corrections as you go,
          and scores at the end.
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 font-heading text-lg font-semibold">Pick a topic</legend>
        <div role="radiogroup" aria-label="Topic" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          <TopicOption
            selected={choice === SURPRISE}
            onSelect={() => setChoice(SURPRISE)}
            className="sm:col-span-2 lg:col-span-1"
          >
            <span className="flex items-center gap-2 font-semibold">
              <Shuffle className="size-4 text-coral-strong" aria-hidden="true" /> Surprise me
            </span>
            <span className="text-xs text-muted-foreground">The coach picks a topic for your level</span>
          </TopicOption>
          {topicsQuery.isPending &&
            Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14 rounded-xl" />)}
          {topics.map((t) => (
            <TopicOption key={t} selected={choice === t} onSelect={() => setChoice(t)}>
              <span className="text-sm font-medium">{t}</span>
            </TopicOption>
          ))}
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <label htmlFor="custom-topic" className="text-sm font-medium">
            Or your own topic
          </label>
          <Input
            id="custom-topic"
            value={custom}
            maxLength={MAX_TOPIC}
            placeholder="e.g. Preparing for a sprint demo"
            onChange={(event) => {
              setCustom(event.target.value)
              setChoice(event.target.value.trim() ? 'custom' : SURPRISE)
            }}
            onFocus={() => customTopic && setChoice('custom')}
            className={cn('sm:max-w-md', choice === 'custom' && 'border-ring')}
          />
        </div>
      </fieldset>

      {pendingWords.length > 0 && (
        <div className="flex flex-col gap-2.5 rounded-2xl bg-surface-muted p-4">
          <p className="flex items-center gap-2 text-sm font-medium">
            <BookOpenText className="size-4 text-teal-strong" aria-hidden="true" /> Try to use these today
          </p>
          <ul className="flex flex-wrap gap-2">
            {pendingWords.map((word) => (
              <li key={word.id}>
                <Badge variant="outline" className="h-7 bg-surface px-3 text-sm">
                  {word.word}
                </Badge>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Using one in a sentence counts, and the coach will notice.
          </p>
        </div>
      )}

      {error && <FormError message={error} />}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <Button
          variant="coral"
          size="lg"
          loading={starting}
          disabled={!canStart}
          onClick={() => onStart(topic)}
          className="w-full sm:w-fit"
        >
          <Mic aria-hidden="true" /> Start talking
        </Button>
        <p className="text-sm text-subtle-foreground">5 minutes is plenty · up to 30 messages</p>
      </div>
    </section>
  )
}

function TopicOption({
  selected,
  onSelect,
  children,
  className,
}: {
  selected: boolean
  onSelect: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-14 flex-col items-start justify-center gap-0.5 rounded-xl border px-4 py-3 text-left transition-[border-color,box-shadow,background-color]',
        selected
          ? 'border-foreground bg-surface shadow-xs ring-1 ring-foreground'
          : 'border-border bg-surface hover:border-border-strong hover:bg-surface-muted/60',
        className,
      )}
    >
      {children}
    </button>
  )
}
