import { cn } from '@/lib/utils'

/** The mark: three stacked bars, read as both a stack and a voice level meter. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8', className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" className="fill-foreground" />
      <rect x="8" y="8.5" width="11" height="4" rx="2" className="fill-coral" />
      <rect x="8" y="14" width="16" height="4" rx="2" className="fill-background" />
      <rect x="8" y="19.5" width="8" height="4" rx="2" className="fill-teal" />
    </svg>
  )
}

export function Logo({ className, showWordmark = true }: { className?: string; showWordmark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      {showWordmark && (
        <span className="font-heading text-xl font-semibold tracking-tight text-foreground">TalkStack</span>
      )}
    </span>
  )
}
