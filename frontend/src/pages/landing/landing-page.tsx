import { motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpenText,
  BriefcaseBusiness,
  Gauge,
  LineChart,
  MessagesSquare,
  Repeat,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/shared/logo'
import { useAuth } from '@/features/auth/auth-provider'
import { cn } from '@/lib/utils'
import { ConversationVisual, DailyWordsVisual, InterviewVisual, ProgressVisual } from './feature-visuals'
import { ProductPreview } from './product-preview'

const ease = [0.22, 1, 0.36, 1] as const

const FEATURES: FeatureRowProps[] = [
  {
    icon: MessagesSquare,
    eyebrow: 'Talk to AI',
    title: 'Talk through your workday with a patient coach',
    text: 'Stand-ups, code reviews, small talk with the team. Keep the conversation going and get up to five gentle corrections on each reply, never a red pen.',
    visual: <ConversationVisual />,
  },
  {
    icon: BookOpenText,
    eyebrow: 'Daily 5 words',
    title: 'Five useful words a day, in your own sentences',
    text: 'Three words at your level and two a step above, from everyday, tech and interview English. Use each one in a sentence and the coach tells you if it sounds natural.',
    visual: <DailyWordsVisual />,
  },
  {
    icon: BriefcaseBusiness,
    eyebrow: 'Interview practice',
    title: 'Rehearse the rounds that decide the offer',
    text: 'HR, technical and project rounds for fresher, junior and mid-level roles. The interviewer asks follow-ups like a real one, and every answer gets a score and a better version.',
    visual: <InterviewVisual />,
  },
  {
    icon: LineChart,
    eyebrow: 'Progress dashboard',
    title: 'See your level climb, mistake by mistake',
    text: 'Your streak, fluency, grammar and vocabulary scores in one place, plus a mistake book of everything the coach corrected, so the same slip doesn’t come back.',
    visual: <ProgressVisual />,
  },
]

const STEPS = [
  {
    icon: Gauge,
    title: 'Test your level',
    text: 'Five short questions, about ten minutes. You get your CEFR level from A1 to C2 and what to work on.',
  },
  {
    icon: Repeat,
    title: 'Practise daily',
    text: 'Learn five words, then a short conversation or interview round. Fifteen minutes keeps your streak alive.',
  },
  {
    icon: TrendingUp,
    title: 'Watch your progress',
    text: 'Scores, streaks and your mistake book show what’s improving. A weekly re-test confirms your new level.',
  },
]

export function LandingPage() {
  const { status } = useAuth()
  const signedIn = status === 'authenticated'

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-surface px-4 py-2 shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="rounded-lg" aria-label="TalkStack home">
            <Logo />
          </Link>
          <nav aria-label="Site" className="flex items-center gap-1 sm:gap-2">
            <a
              href="#features"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground md:inline-block"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground md:inline-block"
            >
              How it works
            </a>
            {signedIn ? (
              <Button asChild size="sm">
                <Link to="/app">Open TalkStack</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Log in</Link>
                </Button>
                <Button asChild size="sm">
                  <Link to="/register">Start free</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="paper-grid overflow-hidden border-b border-border/70">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12 lg:pt-24 lg:pb-28">
            <motion.div
              className="flex flex-col items-start gap-6"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease }}
            >
              <Badge variant="outline" className="h-7 bg-surface px-3 text-sm">
                English practice for software engineers
              </Badge>
              <h1 className="text-[2.6rem] leading-[1.04] font-semibold sm:text-6xl lg:text-[4.25rem]">
                Speak English as confidently as you write code.
              </h1>
              <p className="max-w-xl text-lg text-muted-foreground sm:text-xl">
                Practise stand-ups, code reviews and interviews with an AI coach that corrects you gently and
                shows your progress every day.
              </p>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Button asChild size="lg">
                  <Link to={signedIn ? '/app' : '/register'}>
                    {signedIn ? 'Continue practising' : 'Start free'} <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <a href="#how-it-works">See how it works</a>
                </Button>
              </div>
              <p className="text-sm text-subtle-foreground">Free. Starts with a five-question level test.</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.12, ease }}
            >
              <ProductPreview />
            </motion.div>
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          aria-labelledby="features-title"
          className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28"
        >
          <SectionIntro
            id="features-title"
            title="Practice that fits between pull requests"
            text="Short, focused sessions built around the English engineers actually use at work."
          />
          <div className="flex flex-col gap-20 lg:gap-28">
            {FEATURES.map((feature, index) => (
              <FeatureRow key={feature.eyebrow} reversed={index % 2 === 1} {...feature} />
            ))}
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          aria-labelledby="how-title"
          className="scroll-mt-16 border-y border-border/70 bg-surface-muted/60"
        >
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
            <SectionIntro
              id="how-title"
              title="How it works"
              text="Three steps, and the first one takes ten minutes."
            />
            <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
              {STEPS.map((step, index) => (
                <li
                  key={step.title}
                  className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-xl bg-surface-muted">
                      <step.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-data text-sm text-subtle-foreground">0{index + 1}</span>
                  </div>
                  <h3 className="text-xl font-semibold">{step.title}</h3>
                  <p className="text-muted-foreground">{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Final call to action */}
        <section className="px-4 py-20 sm:px-6 lg:py-28">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 rounded-3xl bg-foreground px-6 py-16 text-center text-background sm:py-20 dark:border dark:border-border dark:bg-surface dark:text-foreground">
            <h2 className="max-w-2xl text-4xl font-semibold sm:text-5xl">
              Your next interview is a conversation. Practise it today.
            </h2>
            <p className="max-w-xl text-lg text-background/75 dark:text-muted-foreground">
              Take the level test, then build a daily habit you can keep.
            </p>
            <Button
              asChild
              size="lg"
              className="bg-background text-foreground hover:bg-background/90 dark:bg-foreground dark:text-background dark:hover:bg-foreground/90"
            >
              <Link to={signedIn ? '/app' : '/register'}>
                {signedIn ? 'Continue practising' : 'Start free'} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <Logo />
          <p>© {new Date().getFullYear()} TalkStack. Built for engineers who want to be heard.</p>
        </div>
      </footer>
    </div>
  )
}

function SectionIntro({ id, title, text }: { id: string; title: string; text: string }) {
  return (
    <div className="mx-auto mb-14 flex max-w-2xl flex-col items-center gap-4 text-center lg:mb-20">
      <h2 id={id} className="text-4xl font-semibold sm:text-5xl">
        {title}
      </h2>
      <p className="text-lg text-muted-foreground">{text}</p>
    </div>
  )
}

interface FeatureRowProps {
  icon: LucideIcon
  eyebrow: string
  title: string
  text: string
  visual: ReactNode
  reversed?: boolean
}

function FeatureRow({ icon: Icon, eyebrow, title, text, visual, reversed = false }: FeatureRowProps) {
  return (
    <motion.article
      className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-16"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6, ease }}
    >
      <div className={cn('flex flex-col gap-4', reversed && 'lg:order-2')}>
        <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
          <span className="grid size-8 place-items-center rounded-lg bg-surface-muted">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          {eyebrow}
        </span>
        <h3 className="text-3xl font-semibold sm:text-4xl">{title}</h3>
        <p className="max-w-lg text-lg text-muted-foreground">{text}</p>
      </div>
      <div className={cn(reversed && 'lg:order-1')}>{visual}</div>
    </motion.article>
  )
}
