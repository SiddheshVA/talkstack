import { useEffect, useState } from 'react'
import { AlertCircle, ListChecks, Settings2, SkipForward, Volume2, VolumeX, X } from 'lucide-react'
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
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { VoiceOrb, type VoiceOrbState } from '@/components/shared/voice-orb'
import { cn } from '@/lib/utils'
import { setAutoSend, setReadAloud, useAutoSend, useReadAloud } from '@/lib/voice-settings'
import { Composer } from './composer'
import {
  countCorrections,
  turnsUsed,
  type ConversationAction,
  type ConversationState,
} from './conversation-machine'
import { CorrectionsPanel } from './corrections-panel'
import { MAX_USER_MESSAGES } from './topics'
import { Transcript } from './transcript'

interface ConversationViewProps {
  state: ConversationState
  dispatch: (action: ConversationAction) => void
  startedAt: number | null
  coachSpeaking: boolean
  voiceSupported: boolean
  onSend: (text: string, speakingSeconds?: number) => void
  onRecordStart: () => void
  onSkip: () => void
  onEnd: () => void
}

const STATUS: Record<VoiceOrbState, string> = {
  speaking: 'Coach is speaking',
  listening: 'Listening…',
  thinking: 'Coach is thinking…',
  idle: 'Your turn',
}

export function ConversationView({
  state,
  dispatch,
  startedAt,
  coachSpeaking,
  voiceSupported,
  onSend,
  onRecordStart,
  onSkip,
  onEnd,
}: ConversationViewProps) {
  const autoSend = useAutoSend()
  const voiceOn = useReadAloud()
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { phase } = state
  const corrections = countCorrections(state.turns)

  const orbState: VoiceOrbState =
    phase === 'recording'
      ? 'listening'
      : phase === 'sending' || phase === 'ending'
        ? 'thinking'
        : phase === 'ai-speaking' && coachSpeaking
          ? 'speaking'
          : 'idle'

  const selectCorrection = (key: string) => {
    dispatch({ type: 'highlight', key })
    // On phones the corrections live in a drawer
    if (window.matchMedia('(max-width: 1023px)').matches) setDrawerOpen(true)
  }

  const toggleVoice = () => {
    if (voiceOn && phase === 'ai-speaking') onSkip()
    setReadAloud(!voiceOn)
  }

  const recordStop = (text: string, speakingSeconds: number) => {
    dispatch({ type: 'recordStopped', text })
    if (autoSend && text.trim()) onSend(text, speakingSeconds || undefined)
  }

  return (
    <div className="grid h-[calc(100dvh-12rem)] grid-cols-1 gap-6 lg:h-[calc(100dvh-5.5rem)] lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-label="Conversation" className="flex min-h-0 flex-col gap-3">
        {/* Header: title and controls side by side; on phones the controls wrap below the title */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div className="flex min-w-0 flex-1 basis-full flex-col sm:basis-0">
            <h1 className="truncate font-heading text-lg font-semibold sm:text-xl">{state.topic}</h1>
            <p className="text-data text-xs text-muted-foreground">
              Turn {Math.min(turnsUsed(state) + 1, MAX_USER_MESSAGES)} of {MAX_USER_MESSAGES}
              {startedAt && (
                <>
                  {' '}
                  · <Elapsed since={startedAt} />
                </>
              )}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {voiceSupported && (
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleVoice}
                aria-pressed={!voiceOn}
                aria-label={voiceOn ? 'Mute the coach' : 'Unmute the coach'}
                title={voiceOn ? 'Coach voice on' : 'Coach voice off'}
              >
                {voiceOn ? <Volume2 /> : <VolumeX />}
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Conversation settings">
                  <Settings2 />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
                  Voice
                </DropdownMenuLabel>
                <DropdownMenuCheckboxItem
                  checked={autoSend}
                  onCheckedChange={(checked) => setAutoSend(checked)}
                  onSelect={(event) => event.preventDefault()}
                >
                  Send when I stop speaking
                </DropdownMenuCheckboxItem>
                {voiceSupported && (
                  <DropdownMenuCheckboxItem
                    checked={voiceOn}
                    onCheckedChange={toggleVoice}
                    onSelect={(event) => event.preventDefault()}
                  >
                    Read the coach’s replies aloud
                  </DropdownMenuCheckboxItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label={`Corrections (${corrections})`}
            >
              <ListChecks aria-hidden="true" />
              <span className="text-data">{corrections}</span>
            </Button>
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

        {/* The orb */}
        <div className="flex flex-col items-center gap-1.5 py-1">
          <VoiceOrb state={orbState} size={88} className="sm:hidden" />
          <VoiceOrb state={orbState} size={128} className="hidden sm:grid" />
          <div className="flex h-8 items-center gap-2">
            <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
              {STATUS[orbState]}
            </p>
            {phase === 'ai-speaking' && coachSpeaking && (
              <Button variant="ghost" size="sm" onClick={onSkip}>
                <SkipForward aria-hidden="true" /> Skip
              </Button>
            )}
          </div>
        </div>

        {/* Transcript */}
        <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <Transcript
            messages={state.messages}
            turns={state.turns}
            highlighted={state.highlighted}
            onSelectCorrection={selectCorrection}
            thinking={phase === 'sending'}
          />
        </div>

        {state.error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl bg-surface-muted px-4 py-3 text-sm sm:flex-row sm:items-center"
          >
            <p className="flex flex-1 items-start gap-2">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-coral-strong" aria-hidden="true" />
              <span>
                {state.error.kind === 'busy'
                  ? `${state.error.message} Your message is back in the box, so you can send it again.`
                  : state.error.message}
              </span>
            </p>
            <div className="flex gap-2">
              {state.error.kind === 'busy' && state.draft.trim() && (
                <Button size="sm" onClick={() => onSend(state.draft)}>
                  Send again
                </Button>
              )}
              {state.error.kind === 'limit' && (
                <Button size="sm" onClick={onEnd}>
                  End and see scores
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

        <Composer
          phase={phase}
          draft={state.draft}
          onDraftChange={(text) => dispatch({ type: 'draftChanged', text })}
          onRecordStart={onRecordStart}
          onRecordStop={recordStop}
          onSend={onSend}
          disabled={state.messagesLeft <= 0}
        />
      </section>

      {/* Corrections: a side panel on desktop */}
      <aside
        aria-label="Corrections"
        className="hidden min-h-0 flex-col gap-3 rounded-2xl border border-border bg-surface p-4 lg:flex"
      >
        <h2 className="flex items-center justify-between font-heading text-lg font-semibold">
          Corrections{' '}
          <span className="text-data text-sm font-normal text-muted-foreground">{corrections}</span>
        </h2>
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          <CorrectionsPanel turns={state.turns} highlighted={state.highlighted} />
        </div>
      </aside>

      {/* ...and a bottom drawer on phones */}
      <Dialog open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DialogContent className="flex max-h-[80dvh] flex-col overflow-hidden max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[80dvh] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Corrections</DialogTitle>
            <DialogDescription>
              Newest first. Tap an underlined phrase in the chat to find its correction.
            </DialogDescription>
          </DialogHeader>
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            <CorrectionsPanel turns={state.turns} highlighted={state.highlighted} />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmEnd} onOpenChange={setConfirmEnd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>End this conversation?</DialogTitle>
            <DialogDescription>
              {state.turns.length > 0
                ? 'We’ll score your English and keep every correction in your mistake book.'
                : 'You haven’t replied yet, so there’s nothing to score. You can start a new one any time.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Keep talking</Button>
            </DialogClose>
            <Button
              onClick={() => {
                setConfirmEnd(false)
                onEnd()
              }}
            >
              End conversation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** mm:ss since `since`, updated every second. */
function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const total = Math.max(0, Math.floor((now - since) / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return (
    <span className={cn(minutes >= 30 && 'text-coral-strong')}>
      <span className="sr-only">Time: </span>
      {minutes}:{seconds}
    </span>
  )
}
