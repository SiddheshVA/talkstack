import { motion, useReducedMotion } from 'framer-motion'
import { Flame, Mic, PartyPopper } from 'lucide-react'
import type { DailyWord } from '@/api/types'
import { Button } from '@/components/ui/button'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { formatLongDate } from '@/lib/dates'
import { cn } from '@/lib/utils'

interface TodayHeaderProps {
  date: string
  words: DailyWord[]
  /** All five were just learned in this session: play the celebration once. */
  celebrate: boolean
  onPractiseNext: (word: DailyWord) => void
}

export function TodayHeader({ date, words, celebrate, onPractiseNext }: TodayHeaderProps) {
  const learned = words.filter((w) => w.status === 'LEARNED').length
  const next = words.find((w) => w.status === 'PENDING')
  const allDone = words.length > 0 && learned === words.length

  return (
    <section
      aria-labelledby="today-words-title"
      className={cn(
        'paper-grid relative overflow-hidden rounded-3xl border bg-surface p-6 shadow-sm sm:p-8',
        allDone ? 'border-teal/45' : 'border-border',
      )}
    >
      {celebrate && <Confetti />}
      <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-muted-foreground">{formatLongDate(date)}</p>
            <h1 id="today-words-title" className="text-3xl font-semibold sm:text-4xl">
              {allDone ? 'All five learned. Well done!' : 'Today’s words'}
            </h1>
            <p className="text-muted-foreground">
              {allDone
                ? 'Your streak is safe for today. New words arrive tomorrow.'
                : 'Use each word in a sentence of your own. Speak it or type it.'}
            </p>
          </div>

          <div className="flex max-w-md flex-col gap-2">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">
                <span className="text-data">{learned}</span> of{' '}
                <span className="text-data">{words.length}</span> learned
              </span>
              {allDone && (
                <span className="inline-flex items-center gap-1 text-amber-strong">
                  <Flame className="size-4" aria-hidden="true" /> Streak safe
                </span>
              )}
            </div>
            <div
              role="progressbar"
              aria-label="Words learned today"
              aria-valuemin={0}
              aria-valuemax={words.length}
              aria-valuenow={learned}
              className="flex gap-1.5"
            >
              {words.map((w) => (
                <span
                  key={w.id}
                  className={cn(
                    'h-2 flex-1 rounded-full transition-colors duration-500',
                    w.status === 'LEARNED' ? 'bg-teal' : 'bg-border-strong',
                  )}
                />
              ))}
            </div>
          </div>

          {next && (
            <Button
              variant="coral"
              size="lg"
              className="w-full sm:w-fit"
              onClick={() => onPractiseNext(next)}
            >
              <Mic aria-hidden="true" /> Practise “{next.word}”
            </Button>
          )}
        </div>
        <div className="hidden lg:block" aria-hidden="true">
          {allDone ? (
            <motion.div
              initial={celebrate ? { scale: 0.8 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 12 }}
              className="grid size-[150px] place-items-center rounded-full bg-teal-soft text-teal-strong"
            >
              <PartyPopper className="size-14" />
            </motion.div>
          ) : (
            <VoiceOrb state="idle" size={150} label="" />
          )}
        </div>
      </div>
    </section>
  )
}

const CONFETTI_COLOURS = ['bg-coral', 'bg-teal', 'bg-amber', 'bg-chart-4', 'bg-foreground']

/** A short, light burst of confetti from the top of the card. Nothing with reduced motion. */
function Confetti() {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return null
  const pieces = Array.from({ length: 36 }, (_, i) => {
    const angle = (i / 36) * Math.PI - Math.PI // spread across the top half
    return {
      id: i,
      x: Math.cos(angle) * (120 + (i % 5) * 40),
      y: 220 + (i % 7) * 30,
      rotate: (i % 2 ? 1 : -1) * (180 + (i % 4) * 90),
      colour: CONFETTI_COLOURS[i % CONFETTI_COLOURS.length],
      delay: (i % 6) * 0.03,
      wide: i % 3 === 0,
    }
  })
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center" aria-hidden="true">
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className={cn('absolute top-6 rounded-[2px]', p.colour, p.wide ? 'h-1.5 w-3' : 'h-2.5 w-1.5')}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, opacity: 0, rotate: p.rotate }}
          transition={{ duration: 1.6, ease: [0.22, 1, 0.36, 1], delay: p.delay }}
        />
      ))}
    </div>
  )
}
