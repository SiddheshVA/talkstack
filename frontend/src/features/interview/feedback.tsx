import { useState } from 'react'
import { ArrowRight, ChevronDown, MessageCircleMore, Sparkles, Volume2, VolumeX } from 'lucide-react'
import type { AnswerEvaluation, CorrectionItem } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MISTAKE_TYPE_LABELS } from '@/lib/mistakes'
import { cn } from '@/lib/utils'

/** "7/10", coloured gently by how strong the answer was (the number is always shown). */
export function ContentScore({ score, size = 'md' }: { score: number | null; size?: 'md' | 'lg' }) {
  const tone =
    score === null
      ? 'bg-surface-muted text-muted-foreground'
      : score >= 7
        ? 'bg-teal-soft text-teal-strong'
        : score >= 4
          ? 'bg-surface-muted text-foreground'
          : 'bg-coral-soft text-coral-strong'
  return (
    <span
      className={cn(
        'text-data inline-flex items-baseline gap-0.5 rounded-xl font-semibold',
        size === 'lg' ? 'px-3.5 py-2 text-3xl' : 'px-2.5 py-1 text-lg',
        tone,
      )}
    >
      {score ?? '—'}
      <span className={cn('font-normal opacity-70', size === 'lg' ? 'text-base' : 'text-xs')}>/10</span>
      <span className="sr-only"> content score</span>
    </span>
  )
}

/** The model answer, folded away until asked for, with a speaker button. */
export function StrongerAnswer({
  text,
  speaking,
  onSpeak,
  onStop,
  defaultOpen = false,
}: {
  text: string
  speaking?: boolean
  onSpeak?: (text: string) => void
  onStop?: () => void
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="rounded-xl border border-teal/30 bg-teal-soft/50">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-teal-strong"
      >
        <span className="flex items-center gap-2">
          <Sparkles className="size-4" aria-hidden="true" /> Stronger answer
        </span>
        <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && (
        <div className="flex flex-col gap-2 px-4 pb-4">
          <p className="text-sm leading-relaxed">{text}</p>
          {onSpeak && (
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 w-fit text-teal-strong"
              onClick={() => (speaking ? onStop?.() : onSpeak(text))}
            >
              {speaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
              {speaking ? 'Stop' : 'Hear it'}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

/** Compact before -> after list for an answer's corrections. */
export function CorrectionList({ corrections }: { corrections: CorrectionItem[] }) {
  if (corrections.length === 0) return null
  return (
    <ul className="flex flex-col gap-2">
      {corrections.map((correction, i) => (
        <li
          key={`${correction.originalText}-${i}`}
          className="flex flex-col gap-1 rounded-xl border border-border p-3 text-sm"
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
            <p className="text-xs text-muted-foreground">{correction.explanation}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

interface FeedbackCardProps {
  evaluation: AnswerEvaluation
  corrections: CorrectionItem[]
  fillerWords: string[]
  speaking: boolean
  onSpeak: (text: string) => void
  onStop: () => void
  onNext: () => void
  /** The last answer: the next step is the results, not another question. */
  nextLabel: string
}

/** PRACTICE mode: how the answer went, shown before the next question. */
export function FeedbackCard({
  evaluation,
  corrections,
  fillerWords,
  speaking,
  onSpeak,
  onStop,
  onNext,
  nextLabel,
}: FeedbackCardProps) {
  return (
    <section
      aria-labelledby="feedback-title"
      className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="feedback-title" className="font-heading text-xl font-semibold">
            Feedback on your answer
          </h2>
          <p className="text-sm text-muted-foreground">Read it, then carry on when you’re ready.</p>
        </div>
        <ContentScore score={evaluation.contentScore} size="lg" />
      </div>

      {evaluation.contentFeedback && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            What you said
          </h3>
          <p className="leading-relaxed">{evaluation.contentFeedback}</p>
        </div>
      )}
      {evaluation.communicationFeedback && (
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            How you said it
          </h3>
          <p className="leading-relaxed">{evaluation.communicationFeedback}</p>
        </div>
      )}

      <CorrectionList corrections={corrections} />

      {fillerWords.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-soft px-3.5 py-2.5 text-xs text-amber-strong">
          <MessageCircleMore className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Filler words: {fillerWords.map((w) => `“${w}”`).join(', ')}. A short pause sounds more confident.
        </p>
      )}

      {evaluation.improvedAnswer && (
        <StrongerAnswer
          text={evaluation.improvedAnswer}
          speaking={speaking}
          onSpeak={onSpeak}
          onStop={onStop}
        />
      )}

      <div className="flex justify-end border-t border-border pt-4">
        <Button size="lg" onClick={onNext}>
          {nextLabel} <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </section>
  )
}
