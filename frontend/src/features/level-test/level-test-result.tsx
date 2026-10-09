import { motion } from 'framer-motion'
import { ArrowRight, BookOpenText, CheckCircle2, Quote, Target } from 'lucide-react'
import { Link } from 'react-router'
import { CEFR_LEVELS, LEVEL_NAMES, type CefrLevel } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { CorrectionCard } from '@/components/shared/correction-card'
import { ProgressRing } from '@/components/shared/progress-ring'
import { cn } from '@/lib/utils'
import { LEVEL_MEANINGS } from './level-meanings'
import type { ShownResult } from './use-level-test'

// Full class names so Tailwind can find them
const LEVEL_TONE: Record<
  CefrLevel,
  { text: string; soft: string; ring: string; fill: string; passed: string }
> = {
  A1: {
    text: 'text-level-a1',
    soft: 'bg-level-a1-soft',
    ring: 'ring-level-a1/25',
    fill: 'bg-level-a1',
    passed: 'bg-level-a1/40',
  },
  A2: {
    text: 'text-level-a2',
    soft: 'bg-level-a2-soft',
    ring: 'ring-level-a2/25',
    fill: 'bg-level-a2',
    passed: 'bg-level-a2/40',
  },
  B1: {
    text: 'text-level-b1',
    soft: 'bg-level-b1-soft',
    ring: 'ring-level-b1/25',
    fill: 'bg-level-b1',
    passed: 'bg-level-b1/40',
  },
  B2: {
    text: 'text-level-b2',
    soft: 'bg-level-b2-soft',
    ring: 'ring-level-b2/25',
    fill: 'bg-level-b2',
    passed: 'bg-level-b2/40',
  },
  C1: {
    text: 'text-level-c1',
    soft: 'bg-level-c1-soft',
    ring: 'ring-level-c1/25',
    fill: 'bg-level-c1',
    passed: 'bg-level-c1/40',
  },
  C2: {
    text: 'text-level-c2',
    soft: 'bg-level-c2-soft',
    ring: 'ring-level-c2/25',
    fill: 'bg-level-c2',
    passed: 'bg-level-c2/40',
  },
}

const ease = [0.22, 1, 0.36, 1] as const

export function LevelTestResult({ result }: { result: ShownResult }) {
  const tone = LEVEL_TONE[result.level]
  const reached = CEFR_LEVELS.indexOf(result.level)
  const scores = [
    { label: 'Fluency', value: result.scores.fluency },
    { label: 'Grammar', value: result.scores.grammar },
    { label: 'Vocabulary', value: result.scores.vocabulary },
  ]

  return (
    <div className="flex flex-col gap-6">
      {/* The reveal */}
      <section
        aria-labelledby="result-title"
        className="paper-grid relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-10 text-center shadow-md sm:px-10 sm:py-14"
      >
        <div className="mx-auto flex max-w-xl flex-col items-center gap-5">
          <motion.p
            className="text-sm font-medium text-muted-foreground"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease }}
          >
            {result.type === 'INITIAL' ? 'Your starting level' : 'Your level this week'}
          </motion.p>

          <div className="relative grid size-36 place-items-center sm:size-40">
            <motion.span
              aria-hidden="true"
              className={cn('absolute inset-0 rounded-full', tone.soft)}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: [0.6, 1.35, 1], opacity: [0, 0.6, 1] }}
              transition={{ duration: 1.1, ease, times: [0, 0.55, 1], delay: 0.15 }}
            />
            <motion.span
              aria-hidden="true"
              className={cn('absolute inset-0 rounded-full ring-8', tone.ring)}
              initial={{ scale: 1, opacity: 0 }}
              animate={{ scale: 1.5, opacity: [0, 0.8, 0] }}
              transition={{ duration: 1.4, ease: 'easeOut', delay: 0.6 }}
            />
            <motion.span
              className={cn('text-data relative text-6xl font-semibold sm:text-7xl', tone.text)}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.35 }}
            >
              {result.level}
            </motion.span>
          </div>

          <motion.div
            className="flex flex-col items-center gap-3"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease, delay: 0.7 }}
          >
            <h1 id="result-title" className="text-4xl font-semibold sm:text-5xl">
              {LEVEL_NAMES[result.level]}
              <span className="sr-only"> ({result.level})</span>
            </h1>
            <p className="max-w-lg text-lg text-muted-foreground">{LEVEL_MEANINGS[result.level]}</p>
          </motion.div>

          {/* Where this sits on the CEFR scale */}
          <motion.ol
            className="mt-2 grid w-full max-w-md grid-cols-6 gap-1.5"
            aria-label={`Level ${reached + 1} of 6 on the CEFR scale`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.9 }}
          >
            {CEFR_LEVELS.map((level, i) => (
              <li key={level} className="flex flex-col items-center gap-1.5">
                <motion.span
                  className={cn(
                    'h-2 w-full origin-left rounded-full',
                    i < reached ? LEVEL_TONE[level].passed : i === reached ? tone.fill : 'bg-border-strong',
                  )}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.4, ease, delay: 1 + i * 0.08 }}
                />
                <span
                  className={cn(
                    'text-data text-xs',
                    i === reached ? cn('font-semibold', tone.text) : 'text-subtle-foreground',
                  )}
                >
                  {level}
                </span>
              </li>
            ))}
          </motion.ol>
        </div>
      </section>

      {/* Scores */}
      <Card>
        <CardHeader>
          <CardTitle>Your scores</CardTitle>
          <CardDescription>Out of 100. They move as you practise.</CardDescription>
        </CardHeader>
        <div className="grid grid-cols-3 gap-2 sm:gap-6">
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
      </Card>

      {result.summary && (
        <Card className="bg-surface-muted shadow-none">
          <div className="flex gap-3">
            <Quote className="mt-1 size-5 shrink-0 text-teal-strong" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h2 className="text-sm font-semibold text-muted-foreground">Coach’s summary</h2>
              <p className="text-lg leading-relaxed">{result.summary}</p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <ListCard
          title="What you do well"
          items={result.strengths}
          empty="Keep practising: strengths show up as your answers grow."
          icon={<CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />}
        />
        <ListCard
          title="What to work on"
          items={result.weaknesses}
          empty="Nothing stood out. Great work."
          icon={<Target className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your mistakes, with better versions</CardTitle>
          <CardDescription>
            {result.fromHistory
              ? 'This test was already graded. Corrections are shown right after a test, and they’re saved to your mistake book.'
              : result.mistakes.length > 0
                ? 'They’re saved to your mistake book, so you can review them later.'
                : 'No clear mistakes this time.'}
          </CardDescription>
        </CardHeader>
        {result.mistakes.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            {result.mistakes.map((mistake, i) => (
              <CorrectionCard
                key={`${mistake.originalText}-${i}`}
                original={mistake.originalText}
                corrected={mistake.correctedText}
                {...(mistake.explanation ? { note: mistake.explanation } : {})}
                className="shadow-xs"
              />
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link to="/app">
            Go to dashboard <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/app/daily-words">
            <BookOpenText aria-hidden="true" /> See today’s 5 words
          </Link>
        </Button>
      </div>
    </div>
  )
}

function ListCard({
  title,
  items,
  empty,
  icon,
}: {
  title: string
  items: string[]
  empty: string
  icon: React.ReactNode
}) {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2.5 text-sm">
          {items.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              {icon}
              {item}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
