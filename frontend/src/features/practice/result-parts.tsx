import { motion } from 'framer-motion'
import { CheckCircle2, Flame, Target } from 'lucide-react'
import { Card, CardTitle } from '@/components/ui/card'
import { ProgressRing } from '@/components/shared/progress-ring'

/** Shared pieces of the conversation and interview results screens. */

export function ScoreRings({ scores }: { scores: { label: string; value: number | null }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:max-w-lg sm:gap-6">
      {scores.map((score) => (
        <div key={score.label} className="flex flex-col items-center gap-2">
          <ProgressRing
            value={score.value ?? 0}
            size={88}
            strokeWidth={8}
            tone="teal"
            label={`${score.label} score`}
          >
            <span className="text-data text-xl font-semibold">
              {score.value === null ? '—' : Math.round(score.value)}
            </span>
          </ProgressRing>
          <span className="text-sm font-medium">{score.label}</span>
        </div>
      ))}
    </div>
  )
}

/** "What went well" (teal ticks) or "What to work on" (neutral targets). */
export function PointsCard({
  title,
  items,
  empty,
  tone,
}: {
  title: string
  items: string[]
  empty: string
  tone: 'good' | 'work'
}) {
  const Icon = tone === 'good' ? CheckCircle2 : Target
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <ul className="flex flex-col gap-2.5 text-sm">
        {items.length === 0 && <li className="text-muted-foreground">{empty}</li>}
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <Icon
              className={
                tone === 'good'
                  ? 'mt-0.5 size-4 shrink-0 text-teal-strong'
                  : 'mt-0.5 size-4 shrink-0 text-muted-foreground'
              }
              aria-hidden="true"
            />
            {item}
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** "6 -> 7 days" when the session moved the streak, otherwise the current streak. Nothing at 0 or unknown. */
export function StreakChip({ before, after }: { before: number | null; after: number | null }) {
  if (after === null || after <= 0) return null
  const changed = before !== null && after !== before
  return (
    <motion.p
      className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-soft px-3.5 py-1.5 text-sm font-medium text-amber-strong"
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.3 }}
    >
      <Flame className="size-4" aria-hidden="true" />
      {changed ? (
        <span>
          <span className="text-data">{before}</span> → <span className="text-data">{after}</span> days
        </span>
      ) : (
        <span>
          <span className="text-data">{after}</span>-day streak
        </span>
      )}
    </motion.p>
  )
}
