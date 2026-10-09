import { CheckCircle2, Clock, Lock, PenLine } from 'lucide-react'
import { CEFR_LEVELS } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LevelBadge } from '@/components/shared/level-badge'
import { PageHeader } from '@/components/shared/page-header'
import { useAuth } from '@/features/auth/auth-provider'

// The backend's five fixed questions (docs/API.md, Level test), easy to harder
const QUESTIONS = [
  'Introduce yourself.',
  'Describe your typical day.',
  'Tell me about a project you worked on and your role in it.',
  'What is the hardest technical problem you solved, and how?',
  'Do you think AI will replace software engineers? Explain your opinion.',
]

const RESULTS = [
  'Your CEFR level, from A1 to C2',
  'Fluency, grammar and vocabulary scores',
  'What you already do well, and what to work on',
  'Your mistakes next to a better version',
]

/** Intro to the level test. The test itself comes in a later step. */
export function LevelTestPage() {
  const { user } = useAuth()
  const firstTest = !user?.currentLevel

  return (
    <>
      <PageHeader
        title={firstTest ? 'Let’s find your starting level' : 'Check your level'}
        description={
          firstTest
            ? 'Answer five short questions in your own words. There are no trick questions: we just want to hear how you explain things. Practice unlocks right after.'
            : 'Retake the test each week to see how far you’ve come. Your dashboard keeps every result.'
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Five questions, easy to harder</CardTitle>
              <Badge>
                <Clock aria-hidden="true" /> About 10 minutes
              </Badge>
            </div>
            <CardDescription>
              Write a few sentences for each. No timer, and you can edit before you submit.
            </CardDescription>
          </CardHeader>
          <ol className="flex flex-col">
            {QUESTIONS.map((question, index) => (
              <li
                key={question}
                className="flex items-start gap-4 border-t border-border py-3.5 first:border-t-0 first:pt-1"
              >
                <span className="text-data grid size-7 shrink-0 place-items-center rounded-lg bg-surface-muted text-xs font-semibold text-muted-foreground">
                  {index + 1}
                </span>
                <span className="pt-0.5 text-sm">{question}</span>
              </li>
            ))}
          </ol>
        </Card>

        <div className="flex flex-col gap-4">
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
            <div className="flex flex-wrap gap-1.5 pt-1" aria-label="CEFR levels from A1 to C2">
              {CEFR_LEVELS.map((level) => (
                <LevelBadge key={level} level={level} size="sm" />
              ))}
            </div>
          </Card>

          {/* Placeholder: a calm "coming soon" note instead of a dead button */}
          <Card className="gap-3 border-dashed border-border-strong bg-surface-muted/60 shadow-none">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-foreground shadow-xs">
                <PenLine className="size-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-heading font-semibold">The test opens here</p>
                  <Badge variant="info">Coming soon</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  It arrives in the next update. You’ll start it right from this page.
                </p>
              </div>
            </div>
            {firstTest && (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Daily words, conversations and interviews adapt to your level, so they unlock after this test.
              </p>
            )}
          </Card>
        </div>
      </div>
    </>
  )
}
