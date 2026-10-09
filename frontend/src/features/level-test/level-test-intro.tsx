import { CheckCircle2, Clock, History, Mic, PenLine, Sparkles } from 'lucide-react'
import type { LevelAssessment } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormError } from '@/components/shared/form-error'
import { LevelBadge } from '@/components/shared/level-badge'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { addDays, formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'

const TIPS = [
  { title: 'Speak naturally', text: 'Talk the way you would to a teammate. There’s no timer.' },
  { title: 'Use full sentences', text: 'Two or three sentences per answer show your level best.' },
  { title: 'Mistakes are fine', text: 'They help us place you well, and you’ll see better versions.' },
]

const RESULTS = [
  'Your CEFR level, from A1 to C2',
  'Fluency, grammar and vocabulary scores',
  'What you do well, and what to work on',
  'Your mistakes next to a better version',
]

interface LevelTestIntroProps {
  firstTest: boolean
  recheckDue: boolean
  history: LevelAssessment[] | undefined
  historyLoading: boolean
  starting: boolean
  startError: string | null
  /** Why the user was sent here, shown as a friendly note. */
  notice?: string | undefined
  onStart: () => void
}

export function LevelTestIntro({
  firstTest,
  recheckDue,
  history,
  historyLoading,
  starting,
  startError,
  notice,
  onStart,
}: LevelTestIntroProps) {
  const latest = history?.[0]
  const title = firstTest
    ? 'Let’s find your starting level'
    : recheckDue
      ? 'Time for your weekly check'
      : 'Check your level'
  const text = firstTest
    ? 'Five short questions, from easy to harder. Answer out loud or type, in your own words. Practice unlocks right after.'
    : recheckDue
      ? 'A week has passed since your last test. Five questions show how far you’ve come.'
      : 'Retake the test any time. Your weekly check keeps your level and practice in step.'

  return (
    <div className="flex flex-col gap-6">
      {notice && (
        <p
          role="status"
          className="flex items-start gap-2.5 rounded-xl bg-info-soft px-4 py-3 text-sm text-info"
        >
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      )}
      <section
        aria-labelledby="level-test-title"
        className={cn(
          'paper-grid relative overflow-hidden rounded-3xl border bg-surface p-6 shadow-sm sm:p-8 lg:p-10',
          recheckDue ? 'border-coral/40' : 'border-border',
        )}
      >
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex flex-col items-start gap-4">
            <div className="flex flex-wrap gap-2">
              <Badge>
                <Clock aria-hidden="true" /> About 5 minutes
              </Badge>
              {recheckDue && <Badge variant="coral">Weekly check due</Badge>}
            </div>
            <h1 id="level-test-title" className="text-3xl font-semibold sm:text-4xl">
              {title}
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">{text}</p>
            {startError && <FormError message={startError} />}
            <div className="flex flex-col items-start gap-2 pt-1">
              <Button
                size="lg"
                variant={firstTest || recheckDue ? 'coral' : 'outline'}
                onClick={onStart}
                loading={starting}
              >
                <Mic aria-hidden="true" /> {firstTest ? 'Start the test' : 'Take the test again'}
              </Button>
              <p className="text-sm text-subtle-foreground">
                5 questions · speak or type · results right away
              </p>
              {!firstTest && !recheckDue && latest && (
                <p className="text-sm text-muted-foreground">
                  Your next weekly check is due on {formatDate(addDays(latest.assessedAt, 7))}.
                </p>
              )}
            </div>
          </div>
          <div className="hidden justify-self-center lg:block" aria-hidden="true">
            <VoiceOrb state="idle" size={180} label="" />
          </div>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Before you start</CardTitle>
            <CardDescription>A few tips for a fair result.</CardDescription>
          </CardHeader>
          <ul className="flex flex-col gap-4">
            {TIPS.map((tip, index) => (
              <li key={tip.title} className="flex items-start gap-3">
                <span className="text-data grid size-7 shrink-0 place-items-center rounded-lg bg-surface-muted text-xs font-semibold text-muted-foreground">
                  {index + 1}
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-semibold">{tip.title}</span>
                  <span className="text-sm text-muted-foreground">{tip.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>What you get</CardTitle>
            <CardDescription>One careful review of all five answers.</CardDescription>
          </CardHeader>
          <ul className="flex flex-col gap-2.5 text-sm">
            {RESULTS.map((result) => (
              <li key={result} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
                {result}
              </li>
            ))}
          </ul>
          {firstTest && (
            <p className="flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2.5 text-sm text-muted-foreground">
              <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Daily words, conversations and interviews adapt to the level you get here.
            </p>
          )}
        </Card>
      </div>

      {!firstTest && <LevelTestHistory history={history} loading={historyLoading} />}
    </div>
  )
}

function LevelTestHistory({
  history,
  loading,
}: {
  history: LevelAssessment[] | undefined
  loading: boolean
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="size-5 text-muted-foreground" aria-hidden="true" /> Your level history
        </CardTitle>
        <CardDescription>Every test you’ve taken, newest first.</CardDescription>
      </CardHeader>
      {loading ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading your level history">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : !history || history.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <PenLine className="size-4" aria-hidden="true" /> Your results will be listed here.
        </p>
      ) : (
        <ol className="flex flex-col">
          {history.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border py-3 first:border-t-0 first:pt-0"
            >
              <LevelBadge level={item.level} showName />
              <span className="text-data text-sm text-muted-foreground">{formatDate(item.assessedAt)}</span>
              <Badge variant="outline" className="sm:ml-auto">
                {item.type === 'INITIAL' ? 'First test' : 'Weekly check'}
              </Badge>
              <span className="w-full text-xs text-muted-foreground sm:w-auto">
                Fluency <span className="text-data text-foreground">{score(item.fluencyScore)}</span> ·
                Grammar <span className="text-data text-foreground">{score(item.grammarScore)}</span> ·
                Vocabulary <span className="text-data text-foreground">{score(item.vocabularyScore)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

const score = (value: number | null) => (value === null ? '—' : Math.round(value))
