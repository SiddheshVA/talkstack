import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const TONES = {
  neutral: 'bg-surface-muted text-foreground',
  coral: 'bg-coral-soft text-coral-strong',
  teal: 'bg-teal-soft text-teal-strong',
  amber: 'bg-amber-soft text-amber-strong',
}

interface StatTileProps {
  label: string
  value: ReactNode
  unit?: string
  icon?: LucideIcon
  tone?: keyof typeof TONES
  hint?: ReactNode
  className?: string
}

export function StatTile({
  label,
  value,
  unit,
  icon: Icon,
  tone = 'neutral',
  hint,
  className,
}: StatTileProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-xs',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span className={cn('grid size-8 place-items-center rounded-lg', TONES[tone])}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-data text-3xl font-semibold text-foreground">{value}</span>
        {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
      </div>
      {hint && <div className="text-xs text-subtle-foreground">{hint}</div>}
    </div>
  )
}
