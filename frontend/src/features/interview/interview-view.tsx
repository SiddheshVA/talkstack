import { useEffect, useState } from 'react'
import {
  AlertCircle,
  BriefcaseBusiness,
  ChevronDown,
  Loader2,
  Send,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { AnswerInput } from '@/components/shared/answer-input'
import { Elapsed } from '@/features/practice/elapsed'
import { Transcript } from '@/features/practice/transcript'
import { cn } from '@/lib/utils'
import { setReadAloud, useReadAloud } from '@/lib/voice-settings'
import { FeedbackCard } from './feedback'
import { questionNumber, type InterviewAction, type InterviewState } from './interview-machine'
import { ANSWER_SECONDS, loadAnswerTimer, MAX_ANSWER, ROUND_LABELS, ROUNDS, saveAnswerTimer } from './options'

interface InterviewViewProps {
  state: InterviewState
  dispatch: (action: InterviewAction) => void
  startedAt: number | null
  coachSpeaking: boolean
  voiceSupported: boolean
  onSend: (text: string, speakingSeconds?: number) => void
  onNext: () => void
  onReplay: () => void
  onStopSpeaking: () => void
  onSpeakText: (text: string) => void
  onEnd: () => void
}

export function InterviewView({
  state,
  dispatch,
  startedAt,
  coachSpeaking,
  voiceSupported,
  onSend,
  onNext,
  onReplay,
  onStopSpeaking,
  onSpeakText,
  onEnd,
}: InterviewViewProps) {
  const voiceOn = useReadAloud()
  const [timerOn, setTimerOn] = useState(loadAnswerTimer)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [historyOpen, setHistoryOpen] = useState(false)
  const { phase } = state
  const lastAnswer = state.answers.at(-1)
  const busy = phase === 'sending' || phase === 'ending' || phase === 'closing'
  const answering = phase === 'idle' || phase === 'ai-speaking' || phase === 'recording' || phase === 'review'
  const round = ROUNDS.find((r) => r.value === state.roundType)
  // Each question gets a fresh answer box (and speaking time)
  const questionKey = `${state.answers.length}`

  const submit = () => {
    if (!state.draft.trim() || busy) return
    onSend(state.draft, seconds || undefined)
    setSeconds(0)
  }

  const toggleTimer = () => {
    saveAnswerTimer(!timerOn)
    setTimerOn(!timerOn)
  }

  const toggleVoice = () => {
    if (voiceOn) onStopSpeaking()
    setReadAloud(!voiceOn)
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-label="Interview" className="flex min-w-0 flex-col gap-5">
        {/* The interviewer */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-full bg-foreground text-background"
            aria-hidden="true"
          >
            <BriefcaseBusiness className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 basis-48 flex-col">
            <p className="text-xs text-muted-foreground">
              Your interviewer · {ROUND_LABELS[state.roundType]}
            </p>
            <h1 className="truncate font-heading text-lg font-semibold">{state.role}</h1>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <Badge variant={state.mode === 'MOCK' ? 'info' : 'outline'}>
              {state.mode === 'MOCK' ? 'Mock' : 'Practice'}
            </Badge>
            {startedAt && (
              <span className="text-data px-1.5 text-xs text-muted-foreground">
                <Elapsed since={startedAt} warnAfterMinutes={45} />
              </span>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleTimer}
              aria-pressed={timerOn}
              aria-label={timerOn ? 'Turn off the 2-minute answer timer' : 'Turn on a 2-minute answer timer'}
              title="2-minute answer timer"
              className={cn(timerOn && 'bg-surface-muted text-foreground')}
            >
              <Timer />
            </Button>
            {voiceSupported && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleVoice}
                aria-pressed={!voiceOn}
                aria-label={voiceOn ? 'Mute the interviewer' : 'Unmute the interviewer'}
              >
                {voiceOn ? <Volume2 /> : <VolumeX />}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmEnd(true)}
              disabled={phase === 'ending'}
            >
              End
            </Button>
          </div>
        </div>

        {/* Progress */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <p className="text-data text-sm font-medium">
              {state.complete
                ? 'All questions answered'
                : `Question ${questionNumber(state)} of ${state.questionCount}`}
            </p>
            {state.isFollowUp && !state.complete && phase !== 'feedback' && (
              <Badge variant="info">Follow-up</Badge>
            )}
          </div>
          <div
            role="progressbar"
            aria-label="Interview progress"
            aria-valuemin={0}
            aria-valuemax={state.questionCount}
            aria-valuenow={state.mainAnswered}
            className="flex gap-1.5"
          >
            {Array.from({ length: state.questionCount }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors duration-300',
                  i < state.mainAnswered ? 'bg-teal' : 'bg-border-strong',
                )}
              />
            ))}
          </div>
        </div>

        {phase === 'feedback' && lastAnswer?.evaluation ? (
          <FeedbackCard
            evaluation={lastAnswer.evaluation}
            corrections={lastAnswer.corrections}
            fillerWords={lastAnswer.fillerWords}
            speaking={coachSpeaking}
            onSpeak={onSpeakText}
            onStop={onStopSpeaking}
            onNext={onNext}
            nextLabel={state.isFollowUp ? 'Answer the follow-up' : 'Next question'}
          />
        ) : (
          <>
            {/* The question */}
            <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
              <p className="text-2xl leading-snug font-semibold sm:text-[1.7rem]" aria-live="polite">
                {state.currentQuestion}
              </p>
              {state.complete ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Scoring your interview next…
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="max-w-xl text-sm text-muted-foreground">
                    Take a breath and think first; there’s no rush. {round?.tip}
                  </p>
                  {voiceSupported && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="-mr-2 text-muted-foreground"
                      onClick={coachSpeaking ? onStopSpeaking : onReplay}
                    >
                      {coachSpeaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
                      {coachSpeaking ? 'Stop' : 'Hear it again'}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {!state.complete && (
              <div className="flex flex-col gap-3">
                <AnswerInput
                  key={questionKey}
                  value={state.draft}
                  onChange={(text) => dispatch({ type: 'draftChanged', text })}
                  label="Your answer"
                  maxLength={MAX_ANSWER}
                  coachSpeaking={coachSpeaking}
                  onRecordingStart={onStopSpeaking}
                  onSpeakingSecondsChange={setSeconds}
                  placeholder="Write your answer as you would say it…"
                  disabled={!answering}
                  orbSize={104}
                />
                {state.error && (
                  <div
                    role="alert"
                    className="flex flex-col gap-3 rounded-xl bg-surface-muted px-4 py-3 text-sm sm:flex-row sm:items-center"
                  >
                    <p className="flex flex-1 items-start gap-2">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-coral-strong" aria-hidden="true" />
                      <span>
                        {state.error.kind === 'busy'
                          ? `${state.error.message} Your answer is still here, so you can submit it again.`
                          : state.error.message}
                      </span>
                    </p>
                    <div className="flex gap-2">
                      {state.error.kind === 'limit' && (
                        <Button size="sm" onClick={onEnd}>
                          See my results
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Dismiss"
                        onClick={() => dispatch({ type: 'dismissError' })}
                      >
                        <X />
                      </Button>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {timerOn && answering ? (
                    <AnswerTimer key={questionKey} running={phase !== 'ai-speaking'} />
                  ) : (
                    <span className="text-sm text-muted-foreground" aria-live="polite">
                      {phase === 'sending' ? 'The interviewer is noting your answer…' : ''}
                    </span>
                  )}
                  <Button
                    size="lg"
                    onClick={submit}
                    disabled={!state.draft.trim() || !answering}
                    loading={phase === 'sending'}
                  >
                    <Send aria-hidden="true" /> Submit answer
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {/* The interview so far: a sidebar on desktop, folded away on phones */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setHistoryOpen((o) => !o)}
            aria-expanded={historyOpen}
            className="flex w-full items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium"
          >
            Interview so far
            <ChevronDown
              className={cn('size-4 transition-transform', historyOpen && 'rotate-180')}
              aria-hidden="true"
            />
          </button>
          {historyOpen && (
            <div className="mt-3 rounded-2xl border border-border bg-surface p-4">
              <Transcript
                messages={state.messages}
                turns={state.answers}
                highlighted={null}
                aiLabel="Interviewer"
              />
            </div>
          )}
        </div>
      </section>

      <aside
        aria-label="Interview so far"
        className="hidden max-h-[calc(100dvh-6rem)] flex-col gap-3 self-start rounded-2xl border border-border bg-surface p-4 lg:sticky lg:top-10 lg:flex"
      >
        <h2 className="font-heading text-lg font-semibold">Interview so far</h2>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <Transcript
            messages={state.messages}
            turns={state.answers}
            highlighted={null}
            aiLabel="Interviewer"
            thinking={phase === 'sending'}
          />
        </div>
      </aside>

      <Dialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>End the interview now?</DialogTitle>
            <DialogDescription>
              {state.answers.length > 0
                ? 'We’ll score the answers you’ve given so far and show the full review.'
                : 'You haven’t answered yet, so there’s nothing to score.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep going</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setConfirmEnd(false)
                onEnd()
              }}
            >
              End interview
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Optional 2-minute countdown per answer: a gentle nudge, never a cut-off. */
function AnswerTimer({ running }: { running: boolean }) {
  const [left, setLeft] = useState(ANSWER_SECONDS)
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [running])
  const minutes = Math.floor(left / 60)
  const seconds = String(left % 60).padStart(2, '0')
  return (
    <p
      className={cn(
        'flex items-center gap-1.5 text-sm',
        left <= 30 ? 'text-coral-strong' : 'text-muted-foreground',
      )}
      role="timer"
      aria-live={left === 0 ? 'polite' : 'off'}
    >
      <Timer className="size-4" aria-hidden="true" />
      {left > 0 ? (
        <span className="text-data">
          {minutes}:{seconds} <span className="sr-only">left to answer</span>
        </span>
      ) : (
        'Time’s up: wrap up your thought and submit.'
      )}
    </p>
  )
}
