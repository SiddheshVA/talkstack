import { ArrowRight, Lightbulb, Mic, Quote } from 'lucide-react'
import { Link } from 'react-router'
import type { CorrectionItem, InterviewAnswerReview } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProgressRing } from '@/components/shared/progress-ring'
import { PointsCard, ScoreRings, StreakChip } from '@/features/practice/result-parts'
import { formatDate, formatDuration } from '@/lib/dates'
import { ContentScore, CorrectionList, StrongerAnswer } from './feedback'
import { interviewSubtitle } from './options'
import type { InterviewResults } from './use-interview'

interface InterviewResultsViewProps {
  data: InterviewResults
  onTryAnother?: () => void
  /** History view: read-only, no CTAs. */
  readOnly?: boolean
  speaking?: boolean
  onSpeak?: (text: string) => void
  onStop?: () => void
}

export function InterviewResultsView({
  data,
  onTryAnother,
  readOnly = false,
  speaking,
  onSpeak,
  onStop,
}: InterviewResultsViewProps) {
  const { session, answers, corrections, streakBefore, streakAfter } = data
  const scores = [
    { label: 'Fluency', value: session.fluencyScore },
    { label: 'Grammar', value: session.grammarScore },
    { label: 'Vocabulary', value: session.vocabularyScore },
  ]
  const facts = [
    { label: 'Questions', value: `${session.mainQuestionsAnswered} / ${session.questionCount}` },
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
        aria-labelledby="results-title"
        className="paper-grid flex flex-col gap-6 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-muted-foreground">
              {readOnly ? formatDate(session.startedAt) : 'Interview complete'}
            </p>
            <h1 id="results-title" className="text-3xl font-semibold sm:text-4xl">
              {session.role}
            </h1>
            <p className="text-muted-foreground">{interviewSubtitle(session)}</p>
          </div>
          {!readOnly && <StreakChip before={streakBefore} after={streakAfter} />}
        </div>

        <div className="grid items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex flex-col items-center gap-2">
            <ProgressRing
              value={session.contentScore ?? 0}
              size={148}
              strokeWidth={12}
              tone="ink"
              label="Overall content score"
            >
              <div className="flex flex-col items-center">
                <span className="text-data text-4xl font-semibold">
                  {session.contentScore === null ? '—' : Math.round(session.contentScore)}
                </span>
                <span className="text-xs text-muted-foreground">of 100</span>
              </div>
            </ProgressRing>
            <span className="text-sm font-medium">Answers</span>
          </div>
          <div className="flex flex-col gap-5">
            <ScoreRings scores={scores} />
            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-t border-border pt-4 sm:flex sm:flex-wrap">
              {facts.map((fact) => (
                <div key={fact.label} className="flex flex-col gap-0.5">
                  <dt className="text-xs text-muted-foreground">{fact.label}</dt>
                  <dd className="text-data text-lg font-semibold">{fact.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {session.summary && (
        <Card className="bg-surface-muted shadow-none">
          <div className="flex gap-3">
            <Quote className="mt-1 size-5 shrink-0 text-teal-strong" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold text-muted-foreground">Interviewer’s summary</h2>
              <p className="text-lg leading-relaxed">{session.summary}</p>
            </div>
          </div>
        </Card>
      )}

      {session.improvementTips.length > 0 && (
        <Card>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="size-5 text-coral-strong" aria-hidden="true" /> Three things for next time
          </CardTitle>
          <ol className="flex flex-col gap-3">
            {session.improvementTips.slice(0, 3).map((tip, i) => (
              <li key={tip} className="flex items-start gap-3">
                <span className="text-data grid size-7 shrink-0 place-items-center rounded-lg bg-surface-muted text-xs font-semibold">
                  {i + 1}
                </span>
                <span className="pt-0.5">{tip}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <PointsCard
          title="What went well"
          items={session.strengths}
          empty="Strengths show up as your answers grow."
          tone="good"
        />
        <PointsCard
          title="What to work on"
          items={session.weaknesses}
          empty="Nothing stood out. Strong round."
          tone="work"
        />
      </div>

      <QuestionReview
        answers={answers}
        corrections={corrections}
        speaking={speaking}
        onSpeak={onSpeak}
        onStop={onStop}
      />

      {!readOnly && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button variant="coral" size="lg" onClick={onTryAnother}>
            <Mic aria-hidden="true" /> Try another round
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/app">
              Back to dashboard <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}
    </div>
  )
}

/** Every question with the answer, its score, feedback, corrections and a stronger answer. */
export function QuestionReview({
  answers,
  corrections,
  speaking,
  onSpeak,
  onStop,
}: {
  answers: InterviewAnswerReview[]
  corrections: CorrectionItem[]
  speaking?: boolean | undefined
  onSpeak?: ((text: string) => void) | undefined
  onStop?: (() => void) | undefined
}) {
  let main = 0
  return (
    <Card className="gap-5">
      <CardHeader>
        <CardTitle>Question by question</CardTitle>
        <CardDescription>
          Your answers with the interviewer’s notes and a stronger version of each.
        </CardDescription>
      </CardHeader>
      {answers.length === 0 ? (
        <p className="text-sm text-muted-foreground">No answers were given in this interview.</p>
      ) : (
        <ol className="flex flex-col gap-4">
          {answers.map((item, i) => {
            if (!item.isFollowUp) main++
            const own = corrections.filter((c) =>
              item.answer.toLowerCase().includes(c.originalText.toLowerCase()),
            )
            return (
              <li key={i} className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <span className="text-data">Question {main}</span>
                      {item.isFollowUp && <Badge variant="info">Follow-up</Badge>}
                    </span>
                    <p className="font-heading text-lg leading-snug font-semibold">{item.question}</p>
                  </div>
                  <ContentScore score={item.evaluation.contentScore} />
                </div>
                <blockquote className="rounded-xl bg-coral-soft/60 px-4 py-3 text-sm leading-relaxed">
                  <span className="mb-1 block text-xs font-medium text-coral-strong">Your answer</span>
                  {item.answer}
                </blockquote>
                {item.evaluation.contentFeedback && (
                  <p className="text-sm leading-relaxed">
                    <span className="font-semibold">What you said: </span>
                    {item.evaluation.contentFeedback}
                  </p>
                )}
                {item.evaluation.communicationFeedback && (
                  <p className="text-sm leading-relaxed">
                    <span className="font-semibold">How you said it: </span>
                    {item.evaluation.communicationFeedback}
                  </p>
                )}
                <CorrectionList corrections={own} />
                {item.evaluation.improvedAnswer && (
                  <StrongerAnswer
                    text={item.evaluation.improvedAnswer}
                    speaking={speaking ?? false}
                    {...(onSpeak ? { onSpeak } : {})}
                    {...(onStop ? { onStop } : {})}
                  />
                )}
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
