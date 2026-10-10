import { useEffect, useRef } from 'react'
import { ArrowRight, CheckCircle2, MessageCircleMore, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { MISTAKE_TYPE_LABELS } from '@/lib/mistakes'
import { cn } from '@/lib/utils'
import { correctionKey, type TurnNotes } from './conversation-machine'

interface CorrectionsPanelProps {
  turns: TurnNotes[]
  highlighted: string | null
  className?: string
}

/** What the coach noticed, newest turn first: corrections, filler words and daily words used. */
export function CorrectionsPanel({ turns, highlighted, className }: CorrectionsPanelProps) {
  const highlightedRef = useRef<HTMLLIElement>(null)
  const withNotes = [...turns]
    .reverse()
    .filter((t) => t.corrections.length > 0 || t.fillerWords.length > 0 || t.dailyWordsUsed.length > 0)

  // Bring a correction into view when it is picked from the transcript
  useEffect(() => {
    highlightedRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [highlighted])

  if (withNotes.length === 0) {
    return (
      <div className={cn('flex flex-col items-center gap-3 px-4 py-10 text-center', className)}>
        <span className="grid size-11 place-items-center rounded-xl bg-surface-muted text-muted-foreground">
          <Sparkles className="size-5" aria-hidden="true" />
        </span>
        <p className="font-medium">Corrections appear here</p>
        <p className="text-sm text-muted-foreground">
          Talk freely. Mistakes are how you learn, and the coach only points out what matters.
        </p>
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-5', className)}>
      {withNotes.map((notes) => (
        <section key={notes.turn} aria-labelledby={`turn-${notes.turn}`} className="flex flex-col gap-2.5">
          <h3 id={`turn-${notes.turn}`} className="text-data text-xs font-medium text-muted-foreground">
            Turn {notes.turn}
          </h3>
          {notes.dailyWordsUsed.map((word) => (
            <p
              key={word}
              className="flex items-center gap-2 rounded-xl bg-teal-soft px-3.5 py-2.5 text-sm font-medium text-teal-strong"
            >
              <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
              Used today’s word: {word}
            </p>
          ))}
          {notes.corrections.length > 0 && (
            <ul className="flex flex-col gap-2.5">
              {notes.corrections.map((correction, index) => {
                const key = correctionKey(notes.turn, index)
                const active = highlighted === key
                return (
                  <li
                    key={key}
                    ref={active ? highlightedRef : undefined}
                    className={cn(
                      'flex flex-col gap-1.5 rounded-xl border bg-surface p-3.5 text-sm transition-[border-color,box-shadow]',
                      active ? 'border-coral-strong ring-3 ring-coral/20' : 'border-border',
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p>
                        <span className="sr-only">You said: </span>
                        <span className="text-before">{correction.originalText}</span>
                      </p>
                      <Badge className="shrink-0">{MISTAKE_TYPE_LABELS[correction.type]}</Badge>
                    </div>
                    <p className="flex items-start gap-1.5 font-medium">
                      <ArrowRight className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
                      <span>
                        <span className="sr-only">Better: </span>
                        {correction.correctedText}
                      </span>
                    </p>
                    {correction.explanation && (
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {correction.explanation}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          {notes.fillerWords.length > 0 && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-soft px-3.5 py-2.5 text-xs text-amber-strong">
              <MessageCircleMore className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>
                Filler words: {notes.fillerWords.map((w) => `“${w}”`).join(', ')}. A short pause works just as
                well.
              </span>
            </p>
          )}
        </section>
      ))}
    </div>
  )
}
