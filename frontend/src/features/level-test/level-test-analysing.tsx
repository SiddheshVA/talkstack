import { useEffect, useState } from 'react'
import { ArrowLeft, RotateCw } from 'lucide-react'
import type { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { VoiceOrb } from '@/components/shared/voice-orb'

const STEPS = [
  'Reading your answers',
  'Checking grammar and word choice',
  'Weighing fluency and vocabulary',
  'Choosing your level',
]

interface LevelTestAnalysingProps {
  error: ApiError | null
  onRetry: () => void
  onBack: () => void
}

/** The calm waiting screen while the AI grades the answers (a few seconds), and its error state. */
export function LevelTestAnalysing({ error, onRetry, onBack }: LevelTestAnalysingProps) {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (error) return
    const timer = window.setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 2200)
    return () => window.clearInterval(timer)
  }, [error])

  if (error) {
    const busy = error.status === 503 || error.status === 0
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-10 text-center" role="alert">
        <VoiceOrb state="idle" size={140} label="Waiting" />
        <h1 className="text-3xl font-semibold">
          {busy ? 'The coach is busy right now' : 'That didn’t work this time'}
        </h1>
        <p className="text-muted-foreground">
          {error.status === 0
            ? 'We couldn’t reach TalkStack. Check your connection and try again.'
            : busy
              ? 'Lots of people are practising at the moment. Try again in a minute.'
              : 'The review didn’t come back properly. Trying again usually works.'}{' '}
          <strong className="font-medium text-foreground">Your answers are saved.</strong>
        </p>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Button size="lg" onClick={onRetry}>
            <RotateCw aria-hidden="true" /> Try again
          </Button>
          <Button size="lg" variant="outline" onClick={onBack}>
            <ArrowLeft aria-hidden="true" /> Back to my answers
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-6 py-10 text-center">
      <VoiceOrb state="thinking" size={200} label="Analysing your answers" />
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold">Analysing your English…</h1>
        <p className="text-muted-foreground" aria-live="polite">
          {STEPS[step]}
        </p>
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {STEPS.map((label, i) => (
          <span
            key={label}
            className={`h-1.5 w-8 rounded-full transition-colors duration-500 ${i <= step ? 'bg-teal' : 'bg-surface-sunken'}`}
          />
        ))}
      </div>
      <p className="text-sm text-subtle-foreground">This usually takes a few seconds.</p>
    </div>
  )
}
