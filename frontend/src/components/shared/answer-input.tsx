import { useId, useRef, useState } from 'react'
import { AlertCircle, Keyboard, Mic, MicOff, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { MicPermissionDialog } from '@/components/shared/mic-permission-dialog'
import { VoiceOrb, type VoiceOrbState } from '@/components/shared/voice-orb'
import { useMicLevel } from '@/hooks/use-mic-level'
import { joinText, useSpeechRecognition, type RecognitionNotice } from '@/hooks/use-speech-recognition'
import { cn } from '@/lib/utils'
import { countWords } from '@/lib/words'
import {
  markMicExplained,
  setInputMode,
  useInputMode,
  useSpeechLang,
  wasMicExplained,
} from '@/lib/voice-settings'

interface AnswerInputProps {
  value: string
  onChange: (value: string) => void
  /** Accessible name of the answer field, e.g. "Your answer". */
  label: string
  /** Minimum length the API accepts (trimmed characters); shows a gentle hint below it. */
  minLength?: number
  /** Minimum number of words instead (e.g. a practice sentence); shows a word-based hint. */
  minWords?: number
  /** Placeholder for typing; voice mode explains itself. */
  placeholder?: string
  /** Server-side validation message for the field (e.g. from a 400). */
  error?: string | null
  maxLength: number
  /** Turns the orb teal while the coach reads something aloud. */
  coachSpeaking?: boolean
  /** Called when a recording starts, e.g. to stop the coach's voice. */
  onRecordingStart?: () => void
  /** Seconds of speech in this answer (for words-per-minute stats). */
  onSpeakingSecondsChange?: (seconds: number) => void
  disabled?: boolean
  /** Size of the voice orb in px (smaller where the question needs the room). */
  orbSize?: number
  className?: string
}

const NOTICES: Record<Exclude<RecognitionNotice, null>, string> = {
  'no-speech': 'We didn’t hear anything. Check that the right microphone is on, then try again.',
  silence: 'Stopped after a pause. Tap the microphone to add more.',
  'max-length': 'That’s the longest we can record in one go. Tap the microphone to continue.',
  error: 'Voice input stopped unexpectedly. Try again, or type your answer.',
}

/**
 * Answer by voice or by typing. Voice: a big coral mic button drives the VoiceOrb, the words appear live, and
 * the text stays editable before it is sent. Falls back to typing when the browser has no speech recognition.
 */
export function AnswerInput({
  value,
  onChange,
  label,
  minLength,
  minWords,
  placeholder = 'Write your answer in a few full sentences…',
  error,
  maxLength,
  coachSpeaking = false,
  onRecordingStart,
  onSpeakingSecondsChange,
  disabled = false,
  orbSize = 148,
  className,
}: AnswerInputProps) {
  const lang = useSpeechLang()
  const preferredMode = useInputMode()
  const mic = useMicLevel()
  const [explainerOpen, setExplainerOpen] = useState(false)
  // Text that was already there when the current recording started; new speech is appended to it
  const base = useRef('')
  const ids = { field: useId(), count: useId(), hint: useId(), status: useId() }

  const recognition = useSpeechRecognition({
    lang,
    onFinalTranscript: (text) => onChange(clamp(joinText(base.current, text), maxLength)),
    onEnd: (seconds) => {
      mic.stop()
      onSpeakingSecondsChange?.(seconds)
    },
  })
  const { supported, status, listening, notice, interimTranscript } = recognition

  const mode = supported ? preferredMode : 'type'
  const length = value.trim().length
  const words = countWords(value)
  const tooShort =
    (minLength !== undefined && length < minLength) || (minWords !== undefined && words < minWords)
  const hint = !tooShort
    ? ''
    : minWords !== undefined
      ? words === 0
        ? `Use at least ${minWords} words.`
        : `A little more, please: at least ${minWords} words (${words} so far).`
      : length === 0
        ? `Answer in at least ${minLength} characters (about one full sentence).`
        : `A little more, please: at least ${minLength} characters (about one full sentence).`
  const orbState: VoiceOrbState = listening ? 'listening' : coachSpeaking ? 'speaking' : 'idle'

  const startRecording = () => {
    base.current = value
    onRecordingStart?.()
    recognition.start()
    void mic.start() // only drives the orb's movement; recognition works without it
  }

  const onMicClick = () => {
    if (listening) {
      recognition.stop()
      return
    }
    if (!wasMicExplained()) {
      setExplainerOpen(true)
      return
    }
    startRecording()
  }

  const switchMode = (next: 'voice' | 'type') => {
    if (listening) recognition.stop()
    setInputMode(next)
  }

  const counter = (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
      <p id={ids.hint} className={cn('text-muted-foreground', !tooShort && 'invisible')} aria-live="polite">
        {hint}
      </p>
      <p
        id={ids.count}
        className={cn('text-data ml-auto', length > maxLength ? 'text-danger' : 'text-subtle-foreground')}
      >
        {length} / {maxLength}
      </p>
    </div>
  )

  if (mode === 'type') {
    return (
      <div className={cn('flex flex-col gap-3', className)}>
        {!supported && (
          <p className="flex items-start gap-2 rounded-xl bg-info-soft px-4 py-3 text-sm text-info">
            <MicOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Voice input isn’t available in this browser, so type your answer here. To speak, open TalkStack
              in Chrome, Edge or Safari.
            </span>
          </p>
        )}
        <label htmlFor={ids.field} className="sr-only">
          {label}
        </label>
        <Textarea
          id={ids.field}
          value={value}
          onChange={(event) => onChange(clamp(event.target.value, maxLength))}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="min-h-40"
          disabled={disabled}
          aria-describedby={`${ids.hint} ${ids.count}`}
        />
        {error && <Notice tone="danger">{error}</Notice>}
        {counter}
        {supported && (
          <Button variant="link" size="sm" className="w-fit px-0" onClick={() => switchMode('voice')}>
            <Mic aria-hidden="true" /> Speak instead
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-col items-center gap-4">
        <VoiceOrb
          state={orbState}
          level={listening && mic.status === 'on' ? mic.level : undefined}
          size={orbSize}
        />
        <Button
          type="button"
          variant={listening ? 'outline' : 'coral'}
          className="size-16 rounded-full [&_svg:not([class*='size-'])]:size-6"
          onClick={onMicClick}
          disabled={disabled || status === 'denied'}
          aria-pressed={listening}
          aria-label={listening ? 'Stop recording' : value ? 'Record more' : 'Start recording'}
        >
          {listening ? <Square className="fill-current" /> : <Mic />}
        </Button>
        <p id={ids.status} className="min-h-5 text-center text-sm text-muted-foreground" aria-live="polite">
          {listening
            ? 'Listening… tap to stop'
            : status === 'denied'
              ? ''
              : value
                ? 'Tap to add more, or edit the text below'
                : 'Tap the microphone and answer out loud'}
        </p>
      </div>

      {status === 'denied' ? (
        <Notice tone="danger">
          Your browser blocked the microphone. Allow it from the icon in the address bar and reload, or type
          your answer.
        </Notice>
      ) : (
        notice && <Notice tone={notice === 'error' ? 'danger' : 'info'}>{NOTICES[notice]}</Notice>
      )}

      <label htmlFor={ids.field} className="sr-only">
        {label}
      </label>
      {listening ? (
        // Read-only while recording: finished words in ink, the phrase still being recognised in grey
        <div
          id={ids.field}
          className="min-h-28 rounded-xl border border-coral/50 bg-surface px-3.5 py-3 text-base leading-relaxed ring-3 ring-coral/15 sm:text-sm"
        >
          {value || interimTranscript ? (
            <>
              <span>{value}</span> <span className="text-subtle-foreground">{interimTranscript}</span>
            </>
          ) : (
            <span className="text-subtle-foreground">Start speaking — your words appear here.</span>
          )}
        </div>
      ) : (
        <Textarea
          id={ids.field}
          value={value}
          onChange={(event) => onChange(clamp(event.target.value, maxLength))}
          placeholder="Your words appear here as you speak. You can edit them before you continue."
          disabled={disabled}
          aria-describedby={`${ids.hint} ${ids.count}`}
        />
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      {counter}
      <Button variant="link" size="sm" className="w-fit px-0" onClick={() => switchMode('type')}>
        <Keyboard aria-hidden="true" /> Type instead
      </Button>

      <MicPermissionDialog
        open={explainerOpen}
        onOpenChange={setExplainerOpen}
        onAllow={() => {
          markMicExplained()
          setExplainerOpen(false)
          startRecording()
        }}
        onTypeInstead={() => {
          markMicExplained()
          setExplainerOpen(false)
          switchMode('type')
        }}
      />
    </div>
  )
}

function Notice({ tone, children }: { tone: 'info' | 'danger'; children: React.ReactNode }) {
  return (
    <p
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2 rounded-xl px-4 py-3 text-sm',
        tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-info-soft text-info',
      )}
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}

function clamp(text: string, max: number) {
  return text.length > max ? text.slice(0, max) : text
}
