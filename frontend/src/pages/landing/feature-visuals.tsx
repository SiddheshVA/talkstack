import { Check, Flame, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { LevelBadge } from '@/components/shared/level-badge'
import { StatTile } from '@/components/shared/stat-tile'

/** Small, static illustrations for the landing feature rows, built from app components. */

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="paper-grid flex min-h-72 flex-col justify-center gap-3 rounded-3xl border border-border bg-surface-muted p-5 sm:p-8"
    >
      {children}
    </div>
  )
}

export function DailyWordsVisual() {
  return (
    <Frame>
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="font-heading text-2xl font-semibold">trade-off</span>
          <div className="flex gap-1.5">
            <Badge variant="info">Tech</Badge>
            <LevelBadge level="B2" size="sm" />
          </div>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          A balance between two things you can’t have at the same time.
        </p>
        <div className="mt-4 rounded-xl bg-surface-muted p-3 text-sm">
          <span className="mb-1 block text-xs font-medium text-muted-foreground">Your sentence</span>
          Caching is a trade-off between speed and fresh data.
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-teal-strong">
          <Check className="size-4" /> Natural and correct. Word learned.
        </p>
      </div>
      <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3 text-sm shadow-xs">
        <span className="text-muted-foreground">Today</span>
        <span className="text-data font-medium">3 / 5 words</span>
      </div>
    </Frame>
  )
}

export function ConversationVisual() {
  return (
    <Frame>
      <div className="max-w-[85%] rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-sm shadow-xs">
        <span className="mb-1 block text-xs font-medium text-teal-strong">Coach</span>
        How did your stand-up go this morning?
      </div>
      <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-foreground px-4 py-3 text-sm text-background shadow-xs">
        It went good. I explained about the bug I fixed yesterday.
      </div>
      <div className="max-w-[85%] rounded-2xl border border-border bg-surface px-4 py-3 text-sm shadow-md">
        <span className="mb-2 block text-xs font-medium text-coral-strong">2 small fixes</span>
        <ul className="flex flex-col gap-1.5">
          <li>
            <span className="text-muted-foreground line-through">went good</span> → <strong>went well</strong>
          </li>
          <li>
            <span className="text-muted-foreground line-through">explained about</span> →{' '}
            <strong>explained</strong>
          </li>
        </ul>
      </div>
    </Frame>
  )
}

export function InterviewVisual() {
  return (
    <Frame>
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">HR</Badge>
        <Badge variant="info">Technical</Badge>
        <Badge variant="outline">Project</Badge>
      </div>
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-md">
        <p className="text-sm font-medium">Tell me about a project you’re proud of.</p>
        <div className="mt-4 flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Content score</span>
            <span className="text-data text-3xl font-semibold">
              8<span className="text-lg text-muted-foreground">/10</span>
            </span>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <Badge variant="success">
              <Check /> Clear structure
            </Badge>
            <Badge variant="streak">Add a number for impact</Badge>
          </div>
        </div>
      </div>
      <p className="px-1 text-xs text-muted-foreground">
        Follow-up: “What would you do differently next time?”
      </p>
    </Frame>
  )
}

export function ProgressVisual() {
  return (
    <Frame>
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Streak" value={12} unit="days" icon={Flame} tone="amber" />
        <StatTile label="Fluency" value={72} unit="/100" icon={TrendingUp} tone="teal" />
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4 shadow-md">
        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Mistake book
        </span>
        <ul className="mt-3 flex flex-col gap-2.5 text-sm">
          {[
            ['Grammar', 'I have went → I went'],
            ['Word choice', 'do a mistake → make a mistake'],
            ['Filler', '“basically” × 6 in one answer'],
          ].map(([type, text]) => (
            <li key={type} className="flex items-center justify-between gap-3">
              <span className="truncate">{text}</span>
              <Badge variant="neutral" className="shrink-0">
                {type}
              </Badge>
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  )
}
