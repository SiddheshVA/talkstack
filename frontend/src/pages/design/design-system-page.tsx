import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { BookOpen, Flame, Mic, Moon, Sparkles, Sun, Target } from 'lucide-react'
import { CEFR_LEVELS } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { CorrectionCard } from '@/components/shared/correction-card'
import { EmptyState } from '@/components/shared/empty-state'
import { Field } from '@/components/shared/field'
import { FormError } from '@/components/shared/form-error'
import { LevelBadge } from '@/components/shared/level-badge'
import { Logo } from '@/components/shared/logo'
import { ProgressRing } from '@/components/shared/progress-ring'
import { StatTile } from '@/components/shared/stat-tile'
import { useTheme } from '@/lib/theme'

const SWATCHES = [
  { name: 'Paper', token: 'bg-background' },
  { name: 'Surface', token: 'bg-surface' },
  { name: 'Ink', token: 'bg-foreground' },
  { name: 'Coral', token: 'bg-coral' },
  { name: 'Teal', token: 'bg-teal' },
  { name: 'Amber', token: 'bg-amber' },
  { name: 'Danger', token: 'bg-danger' },
  { name: 'Info', token: 'bg-info' },
]

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section
      className="flex flex-col gap-5 border-t border-border pt-10"
      aria-labelledby={`section-${title}`}
    >
      <div className="flex flex-col gap-1">
        <h2 id={`section-${title}`} className="text-2xl font-semibold">
          {title}
        </h2>
        {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

/** Living reference for the design system (route /dev). See docs/DESIGN.md. */
export function DesignSystemPage() {
  const { resolvedTheme, toggleTheme } = useTheme()
  const [saving, setSaving] = useState(false)
  const [email, setEmail] = useState('priya@')

  const fakeSave = () => {
    setSaving(true)
    window.setTimeout(() => {
      setSaving(false)
      toast.success('Saved', { description: 'Your answer was added to the mistake book.' })
    }, 1200)
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="rounded-lg" aria-label="TalkStack home">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/dev/orb">Voice orb</Link>
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 pt-10 pb-24 sm:px-6">
        <div className="flex flex-col gap-3">
          <p className="text-data text-sm text-coral-strong">Design system</p>
          <h1 className="text-4xl font-semibold sm:text-5xl">Warm, confident, calm.</h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            A safe place to make mistakes while speaking. Every component below uses the tokens in
            docs/DESIGN.md and works in light and dark mode.
          </p>
        </div>

        <Section
          title="Colour"
          description="Coral means the user is speaking; teal means success or the coach speaking."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SWATCHES.map((swatch) => (
              <div key={swatch.name} className="flex flex-col gap-2">
                <div className={`h-16 rounded-xl border border-border ${swatch.token}`} />
                <span className="text-sm font-medium">{swatch.name}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="Type"
          description="Bricolage Grotesque for headings, Inter for text, JetBrains Mono for data."
        >
          <div className="flex flex-col gap-3">
            <p className="font-heading text-5xl font-semibold tracking-tight">Tell me about a project</p>
            <p className="font-heading text-2xl font-semibold">Interview practice</p>
            <p className="max-w-2xl">
              Body text is Inter at 16px with relaxed line height, so long feedback stays easy to read.
            </p>
            <p className="text-data text-sm text-muted-foreground">Score 82 · B2 · 12:04</p>
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="coral">
              <Mic /> Start speaking
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">End session</Button>
            <Button variant="link">Link</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" variant="outline" aria-label="Microphone">
              <Mic />
            </Button>
            <Button loading={saving} onClick={fakeSave}>
              Save with loading
            </Button>
            <Button disabled>Disabled</Button>
          </div>
        </Section>

        <Section
          title="Form fields"
          description="Errors appear under the field, are linked with aria-describedby, and never rely on colour alone."
        >
          <div className="grid max-w-md gap-5">
            <Field label="Name" hint="As you'd like the coach to call you">
              {(control) => <Input {...control} placeholder="Priya" />}
            </Field>
            <Field
              label="Email"
              error={email.includes('.') ? undefined : 'Enter a valid email, like priya@example.com'}
            >
              {(control) => (
                <Input {...control} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              )}
            </Field>
            <FormError message="The coach is busy right now. Please try again in a moment." />
          </div>
        </Section>

        <Section
          title="Badges and CEFR levels"
          description="Levels move from cool (A1) to warm (C2); the code and name are always shown or announced."
        >
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="coral">Speaking</Badge>
            <Badge variant="success">Correct</Badge>
            <Badge variant="streak">
              <Flame /> 7 days
            </Badge>
            <Badge variant="danger">Needs work</Badge>
            <Badge variant="info">Mock interview</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            {CEFR_LEVELS.map((level) => (
              <LevelBadge key={level} level={level} showName />
            ))}
            <LevelBadge level={null} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {CEFR_LEVELS.map((level) => (
              <LevelBadge key={level} level={level} size="sm" />
            ))}
            <LevelBadge level="B2" size="lg" showName />
          </div>
        </Section>

        <Section title="Cards and stats">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              label="Streak"
              value={7}
              unit="days"
              icon={Flame}
              tone="amber"
              hint="Longest: 12 days"
            />
            <StatTile label="Fluency" value={78} unit="/ 100" icon={Mic} tone="coral" hint="+4 this week" />
            <StatTile label="Words learned" value={42} icon={BookOpen} tone="teal" />
            <StatTile label="Interview score" value="—" icon={Target} hint="No interviews yet" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Progress to C1</CardTitle>
                <CardDescription>Based on your last 10 sessions</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-6">
                <ProgressRing value={64} label="Progress to C1" />
                <ProgressRing value={82} tone="coral" size={72} strokeWidth={6} label="Fluency score">
                  <span className="text-data text-sm font-semibold">82</span>
                </ProgressRing>
                <ProgressRing value={40} tone="amber" size={72} strokeWidth={6} label="Weekly goal" />
              </CardContent>
              <CardFooter>
                <Button variant="outline" size="sm">
                  See details
                </Button>
              </CardFooter>
            </Card>
            <CorrectionCard
              original="I have went to the standup yesterday."
              corrected="I went to the standup yesterday."
              note="Use the past simple with a finished time like “yesterday”."
            />
          </div>
        </Section>

        <Section title="Loading and empty states">
          <div className="grid gap-4 md:grid-cols-2">
            <Card aria-busy="true" aria-label="Loading">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-10 w-28" />
            </Card>
            <EmptyState
              icon={Sparkles}
              title="No mistakes yet"
              description="Finish a conversation and the coach will collect your corrections here."
              action={<Button variant="coral">Start a conversation</Button>}
            />
          </div>
        </Section>

        <Section title="Toasts and dialogs">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => toast.success('Word learned', { description: '“Trade-off” is in your list.' })}
            >
              Success toast
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.error('Couldn’t reach TalkStack. Check your connection.')}
            >
              Error toast
            </Button>
            <Button variant="outline" onClick={() => toast('Session saved')}>
              Plain toast
            </Button>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Open dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>End this interview?</DialogTitle>
                  <DialogDescription>
                    You answered 3 of 5 questions. We’ll score what you have so far.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Keep going</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="destructive">End and score</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </Section>
      </main>
    </div>
  )
}
