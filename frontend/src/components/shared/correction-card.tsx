import { ArrowRight, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CorrectionCardProps {
  original: string
  corrected: string
  note?: string
  className?: string
}

/** One correction from the coach: what was said, the better version, and why. */
export function CorrectionCard({ original, corrected, note, className }: CorrectionCardProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-md',
        className,
      )}
    >
      <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        <Sparkles className="size-3.5 text-coral-strong" aria-hidden="true" />
        Gentle correction
      </div>
      <p className="text-sm text-muted-foreground">
        <span className="sr-only">You said: </span>
        <span className="line-through decoration-danger/60 decoration-1">{original}</span>
      </p>
      <p className="flex items-start gap-2 text-sm font-medium text-foreground">
        <ArrowRight className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
        <span>
          <span className="sr-only">Better: </span>
          {corrected}
        </span>
      </p>
      {note && <p className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}
