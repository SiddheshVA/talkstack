import { LEVEL_NAMES, type CefrLevel } from '@/api/types'
import { cn } from '@/lib/utils'

// Full class names so Tailwind can find them
const LEVEL_CLASSES: Record<CefrLevel, string> = {
  A1: 'bg-level-a1-soft text-level-a1 ring-level-a1/20',
  A2: 'bg-level-a2-soft text-level-a2 ring-level-a2/20',
  B1: 'bg-level-b1-soft text-level-b1 ring-level-b1/20',
  B2: 'bg-level-b2-soft text-level-b2 ring-level-b2/20',
  C1: 'bg-level-c1-soft text-level-c1 ring-level-c1/20',
  C2: 'bg-level-c2-soft text-level-c2 ring-level-c2/20',
}

const SIZES = {
  sm: 'h-6 gap-1.5 px-2 text-xs',
  md: 'h-7 gap-2 px-2.5 text-sm',
  lg: 'h-10 gap-2.5 px-3.5 text-base',
}

interface LevelBadgeProps {
  level: CefrLevel | null
  size?: keyof typeof SIZES
  /** Adds the level name after the code: "B1 Intermediate". */
  showName?: boolean
  className?: string
}

/** A CEFR level, colour-coded from cool (A1) to warm (C2). The colour never carries meaning alone. */
export function LevelBadge({ level, size = 'md', showName = false, className }: LevelBadgeProps) {
  if (!level) {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full bg-surface-muted font-medium text-muted-foreground ring-1 ring-border ring-inset',
          SIZES[size],
          className,
        )}
      >
        No level yet
      </span>
    )
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full font-medium ring-1 ring-inset',
        LEVEL_CLASSES[level],
        SIZES[size],
        className,
      )}
      title={`${level} · ${LEVEL_NAMES[level]}`}
    >
      <span className="text-data font-semibold">{level}</span>
      {showName ? <span>{LEVEL_NAMES[level]}</span> : <span className="sr-only">{LEVEL_NAMES[level]}</span>}
    </span>
  )
}
