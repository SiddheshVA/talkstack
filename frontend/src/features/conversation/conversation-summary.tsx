import { ArrowRight, CheckCircle2, Mic, Quote } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CorrectionCard } from '@/components/shared/correction-card'
import { PointsCard, ScoreRings, StreakChip } from '@/features/practice/result-parts'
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
          <StreakChip before={streakBefore} after={streakAfter} />
        </div>

        <ScoreRings scores={scores} />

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
        <PointsCard
          title="What went well"
          items={session.strengths}
          empty="Keep talking: strengths show up in longer chats."
          tone="good"
        />
        <PointsCard
          title="What to work on"
          items={session.weaknesses}
          empty="Nothing stood out. Nice work."
          tone="work"
        />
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
