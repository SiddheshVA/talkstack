import { useState, type ReactNode } from 'react'
import {
  BriefcaseBusiness,
  Cloud,
  Code2,
  Database,
  Layers,
  Mic,
  MonitorSmartphone,
  Server,
} from 'lucide-react'
import type { InterviewStartRequest } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { FormError } from '@/components/shared/form-error'
import { cn } from '@/lib/utils'
import {
  DIFFICULTIES,
  loadSetup,
  MAX_PROJECT_CONTEXT,
  MAX_QUESTIONS,
  MIN_QUESTIONS,
  MODES,
  ROLES,
  ROUNDS,
  saveSetup,
  type InterviewSetup as Setup,
} from './options'

const ROLE_ICONS: Record<string, typeof Server> = {
  'Java Backend Developer': Server,
  'Frontend Developer': MonitorSmartphone,
  'Full Stack Developer': Layers,
  'SDE-1': Code2,
  'Data Engineer': Database,
  'DevOps Engineer': Cloud,
}

const PROJECT_PLACEHOLDER =
  'e.g. A food-delivery app for our college canteen. I built the Spring Boot backend and the order API; ' +
  'the hardest part was handling payment failures. 300 students used it in the first month.'

interface InterviewSetupProps {
  starting: boolean
  error: string | null
  onStart: (request: InterviewStartRequest) => void
}

export function InterviewSetupForm({ starting, error, onStart }: InterviewSetupProps) {
  const [setup, setSetup] = useState<Setup>(loadSetup)
  const update = (patch: Partial<Setup>) => setSetup((current) => ({ ...current, ...patch }))
  const projectRound = setup.roundType === 'PROJECT'
  const context = setup.projectContext.trim()

  const start = () => {
    saveSetup(setup)
    onStart({
      role: setup.role,
      roundType: setup.roundType,
      difficulty: setup.difficulty,
      mode: setup.mode,
      questionCount: setup.questionCount,
      ...(projectRound && context ? { projectContext: context } : {}),
    })
  }

  return (
    <section
      aria-labelledby="interview-title"
      className="flex flex-col gap-8 rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-col gap-2">
        <h1 id="interview-title" className="text-3xl font-semibold sm:text-4xl">
          Interview practice
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          A calm, realistic interview for your role. The interviewer asks one question at a time and may
          follow up, just like the real thing.
        </p>
      </div>

      <Group label="Role">
        <div role="radiogroup" aria-label="Role" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = ROLE_ICONS[role.value] ?? BriefcaseBusiness
            return (
              <Choice
                key={role.value}
                selected={setup.role === role.value}
                onSelect={() => update({ role: role.value })}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="text-sm font-semibold">{role.value}</span>
                </span>
                <span className="pl-6.5 text-xs text-muted-foreground">{role.hint}</span>
              </Choice>
            )
          })}
        </div>
      </Group>

      <Group label="Round">
        <div role="radiogroup" aria-label="Round" className="grid gap-2.5 md:grid-cols-3">
          {ROUNDS.map((round) => (
            <Choice
              key={round.value}
              selected={setup.roundType === round.value}
              onSelect={() => update({ roundType: round.value })}
            >
              <span className="text-sm font-semibold">{round.label}</span>
              <span className="text-xs text-muted-foreground">{round.text}</span>
            </Choice>
          ))}
        </div>
        {projectRound && (
          <div className="flex flex-col gap-2 pt-2">
            <label htmlFor="project-context" className="text-sm font-medium">
              Your project, in a few sentences{' '}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="project-context"
              value={setup.projectContext}
              maxLength={MAX_PROJECT_CONTEXT}
              onChange={(event) => update({ projectContext: event.target.value })}
              placeholder={PROJECT_PLACEHOLDER}
              className="min-h-28"
              aria-describedby="project-context-hint"
            />
            <p id="project-context-hint" className="flex justify-between gap-4 text-xs text-muted-foreground">
              <span>
                What it does, your part in it, one hard problem, and a result. The questions build on it.
              </span>
              <span className="text-data shrink-0">
                {setup.projectContext.length} / {MAX_PROJECT_CONTEXT}
              </span>
            </p>
          </div>
        )}
      </Group>

      <div className="grid gap-8 md:grid-cols-2">
        <Group label="Experience">
          <Segmented
            label="Experience"
            options={DIFFICULTIES.map((d) => ({ value: d.value, label: d.label, hint: d.text }))}
            value={setup.difficulty}
            onChange={(difficulty) => update({ difficulty })}
          />
        </Group>
        <Group label="Questions">
          <Segmented
            label="Number of questions"
            options={Array.from({ length: MAX_QUESTIONS - MIN_QUESTIONS + 1 }, (_, i) => {
              const n = MIN_QUESTIONS + i
              return { value: n, label: String(n) }
            })}
            value={setup.questionCount}
            onChange={(questionCount) => update({ questionCount })}
            mono
          />
          <p className="text-xs text-muted-foreground">About 2 minutes per question, plus follow-ups.</p>
        </Group>
      </div>

      <Group label="Mode">
        <div role="radiogroup" aria-label="Mode" className="grid gap-2.5 sm:grid-cols-2">
          {MODES.map((mode) => (
            <Choice
              key={mode.value}
              selected={setup.mode === mode.value}
              onSelect={() => update({ mode: mode.value })}
            >
              <span className="text-sm font-semibold">{mode.label}</span>
              <span className="text-xs text-muted-foreground">{mode.text}</span>
            </Choice>
          ))}
        </div>
      </Group>

      {error && <FormError message={error} />}

      <div className="flex flex-col gap-2 border-t border-border pt-6 sm:flex-row sm:items-center sm:gap-4">
        <Button variant="coral" size="lg" loading={starting} onClick={start} className="w-full sm:w-fit">
          <Mic aria-hidden="true" /> Start interview
        </Button>
        <p className="text-sm text-subtle-foreground">
          {setup.questionCount} questions ·{' '}
          {setup.mode === 'PRACTICE' ? 'feedback after each answer' : 'feedback at the end'}
        </p>
      </div>
    </section>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 font-heading text-lg font-semibold">{label}</legend>
      {children}
    </fieldset>
  )
}

function Choice({
  selected,
  onSelect,
  children,
}: {
  selected: boolean
  onSelect: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex min-h-16 flex-col items-start justify-center gap-1 rounded-xl border bg-surface px-4 py-3 text-left transition-[border-color,box-shadow,background-color]',
        selected
          ? 'border-foreground shadow-xs ring-1 ring-foreground'
          : 'border-border hover:border-border-strong hover:bg-surface-muted/60',
      )}
    >
      {children}
    </button>
  )
}

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  mono = false,
}: {
  label: string
  options: { value: T; label: string; hint?: string }[]
  value: T
  onChange: (value: T) => void
  mono?: boolean
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-full gap-1 rounded-xl bg-surface-muted p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex min-h-11 flex-1 flex-col items-center justify-center rounded-lg px-2 py-1.5 text-sm font-medium transition-colors',
            mono && 'text-data',
            value === option.value
              ? 'bg-surface text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
          {option.hint && (
            <span className="text-[11px] font-normal text-subtle-foreground">{option.hint}</span>
          )}
        </button>
      ))}
    </div>
  )
}
