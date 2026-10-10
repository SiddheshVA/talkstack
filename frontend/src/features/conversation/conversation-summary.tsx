import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, Flame, Mic, Quote, Target } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CorrectionCard } from '@/components/shared/correction-card'
import { ProgressRing } from '@/components/shared/progress-ring'
import { formatDuration } from '@/lib/dates'
import type { SummaryData } from './use-conversation'

interface ConversationSummaryProps {
  data: SummaryData
  onPractiseAgain: () => void
}

export function ConversationSummaryView({ data, onPractiseAgain }: ConversationSummaryProps) {
  const { session, turns, streakBefore, streakAfter } = data
  const corrections = turns.flatMap((t) => t.corrections)
  const wordsUsed = [...new Set(turns.flatMap((t) => t.dailyWordsUsed))]
  const streakChanged = streakAfter !== null && streakBefore !== null && streakAfter !== streakBefore
  const scores = [
    { label: 'Fluency', value: session.fluencyScore },
    { label: 'Grammar', value: session.grammarScore },
    { label: 'Vocabulary', value: session.vocabularyScore },
  ]
  const facts = [
    { label: 'Turns', value: String(session.userMessageCount) },
    ...(session.wordsPerMinute !== null
      ? [{ label: 'Words per minute', value: String(Math.round(session.wordsPerMinute)) }]
      : []),
    { label: 'Filler words', value: String(session.fillerWordCount ?? 0) },
    ...(formatDuration(session.durationSeconds)
      ? [{ label: 'Time', value: formatDuration(session.durationSeconds)! }]
      : []),
  ]

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby="summary-title"
        className="paper-grid flex flex-col gap-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-muted-foreground">Conversation finished</p>
            <h1 id="summary-title" className="text-3xl font-semibold sm:text-4xl">
              {session.topic}
            </h1>
          </div>
          {streakAfter !== null && streakAfter > 0 && (
            <motion.p
              className="inline-flex w-fit items-center gap-2 rounded-full bg-amber-soft px-3.5 py-1.5 text-sm font-medium text-amber-strong"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.3 }}
            >
              <Flame className="size-4" aria-hidden="true" />
              {streakChanged ? (
                <span>
                  <span className="text-data">{streakBefore}</span> →{' '}
                  <span className="text-data">{streakAfter}</span> days
                </span>
              ) : (
                <span>
                  <span className="text-data">{streakAfter}</span>-day streak
                </span>
              )}
            </motion.p>
          )}
        </div>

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

        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-t border-border pt-5 sm:flex sm:flex-wrap">
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="text-data text-lg font-semibold">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {session.summary && (
        <Card className="bg-surface-muted shadow-none">
          <div className="flex gap-3">
            <Quote className="mt-1 size-5 shrink-0 text-teal-strong" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold text-muted-foreground">Coach’s summary</h2>
              <p className="text-lg leading-relaxed">{session.summary}</p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardTitle>What went well</CardTitle>
          <ul className="flex flex-col gap-2.5 text-sm">
            {session.strengths.length === 0 && (
              <li className="text-muted-foreground">Keep talking: strengths show up in longer chats.</li>
            )}
            {session.strengths.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle>What to work on</CardTitle>
          <ul className="flex flex-col gap-2.5 text-sm">
            {session.weaknesses.length === 0 && (
              <li className="text-muted-foreground">Nothing stood out. Nice work.</li>
            )}
            {session.weaknesses.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <Target className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {wordsUsed.length > 0 && (
        <Card className="gap-3">
          <CardTitle>Today’s words you used</CardTitle>
          <ul className="flex flex-wrap gap-2">
            {wordsUsed.map((word) => (
              <li key={word}>
                <Badge variant="success" className="h-7 px-3 text-sm">
                  <CheckCircle2 aria-hidden="true" /> {word}
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Corrections from this conversation</CardTitle>
          <CardDescription>
            {corrections.length > 0
              ? 'They’re saved to your mistake book.'
              : 'No corrections this time. Clear and natural.'}
          </CardDescription>
        </CardHeader>
        {corrections.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {corrections.map((correction, i) => (
              <CorrectionCard
                key={`${correction.originalText}-${i}`}
                original={correction.originalText}
                corrected={correction.correctedText}
                {...(correction.explanation ? { note: correction.explanation } : {})}
                className="shadow-xs"
              />
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="coral" size="lg" onClick={onPractiseAgain}>
          <Mic aria-hidden="true" /> Practise again
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link to="/app">
            Back to dashboard <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  )
}
