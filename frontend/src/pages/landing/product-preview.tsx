import { Flame, Sparkles, TrendingUp } from 'lucide-react'
import { LevelBadge } from '@/components/shared/level-badge'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { cn } from '@/lib/utils'

// Example fluency scores for one week (static marketing data)
const WEEK = [
  { day: 'M', score: 52 },
  { day: 'T', score: 55 },
  { day: 'W', score: 54 },
  { day: 'T', score: 59 },
  { day: 'F', score: 61 },
  { day: 'S', score: 63 },
  { day: 'S', score: 66 },
]

/** Hero visual: a conversation with an inline correction, and a mini dashboard. Built from app components. */
export function ProductPreview() {
  return (
    <figure className="relative mx-auto w-full max-w-[540px] lg:mr-0">
      <figcaption className="sr-only">
        Example: the coach asks how a release went. You answer “Yesterday we have deployed the new search
        service”, and the coach suggests “Yesterday we deployed the new search service”. Your mini dashboard
        shows level B1, a 12-day streak and fluency rising from 52 to 66 this week.
      </figcaption>
      <div aria-hidden="true" className="flex flex-col">
        <ConversationCard />
        <MiniDashboard />
      </div>
    </figure>
  )
}

function ConversationCard() {
  return (
    <div className="rounded-3xl border border-border bg-surface p-5 pb-12 shadow-lg sm:p-6 sm:pb-12 lg:ml-10 lg:pb-16">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <VoiceOrb state="speaking" size={40} label="" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-semibold">Conversation</span>
            <span className="truncate text-xs text-muted-foreground">Talking about your week</span>
          </div>
        </div>
        <span className="text-data rounded-md bg-surface-muted px-2 py-1 text-xs text-muted-foreground">
          03:42
        </span>
      </div>

      <div className="mt-5 flex flex-col gap-3 text-sm leading-relaxed">
        <Bubble from="coach">How did the release go yesterday?</Bubble>
        <Bubble from="user">
          It went well! Yesterday we{' '}
          <del className="text-muted-foreground decoration-danger/70 decoration-2">have deployed</del>{' '}
          <ins className="rounded-md bg-teal-soft px-1 py-0.5 font-medium text-teal-strong no-underline">
            deployed
          </ins>{' '}
          the new search service.
        </Bubble>
        <p className="ml-auto flex max-w-[85%] items-start gap-1.5 text-xs text-muted-foreground">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-coral-strong" />
          Use the past simple with a finished time like “yesterday”.
        </p>
        <Bubble from="coach">Nice! What was the trickiest part of the rollout?</Bubble>
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-surface-muted px-3 py-2.5">
        <VoiceOrb state="listening" size={36} label="" />
        <span className="text-sm font-medium">Listening…</span>
        <span className="ml-auto text-xs text-muted-foreground">Speak or type</span>
      </div>
    </div>
  )
}

function Bubble({ from, children }: { from: 'coach' | 'user'; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        'max-w-[85%] rounded-2xl px-4 py-3',
        from === 'coach' ? 'rounded-tl-md bg-surface-muted' : 'ml-auto rounded-tr-md bg-coral-soft',
      )}
    >
      <span
        className={cn(
          'mb-1 block text-xs font-medium',
          from === 'coach' ? 'text-teal-strong' : 'text-coral-strong',
        )}
      >
        {from === 'coach' ? 'Coach' : 'You'}
      </span>
      {children}
    </div>
  )
}

function MiniDashboard() {
  const max = Math.max(...WEEK.map((d) => d.score))
  const min = 40
  return (
    <div className="relative z-10 mx-4 -mt-6 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 shadow-md sm:mx-8 lg:mx-0 lg:-mt-12 lg:w-[300px]">
      <div className="flex items-center justify-between gap-2">
        <LevelBadge level="B1" size="sm" showName />
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-amber-soft px-2 text-xs font-medium text-amber-strong">
          <Flame className="size-3.5" />
          <span className="text-data">12</span> days
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-xs font-medium text-muted-foreground">Fluency this week</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-strong">
            <TrendingUp className="size-3.5" />
            <span className="text-data">+14</span>
          </span>
        </div>
        <div className="flex h-16 items-end gap-1.5">
          {WEEK.map((point, index) => (
            <div key={index} className="flex flex-1 flex-col items-center gap-1">
              <div
                className={cn('w-full rounded-t-md', index === WEEK.length - 1 ? 'bg-teal' : 'bg-teal/25')}
                style={{ height: `${((point.score - min) / (max - min)) * 44 + 4}px` }}
              />
              <span className="text-data text-[10px] text-subtle-foreground">{point.day}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
