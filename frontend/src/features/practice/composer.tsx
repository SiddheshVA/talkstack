import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AlertCircle, Keyboard, Mic, Send, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { MicPermissionDialog } from '@/components/shared/mic-permission-dialog'
import { joinText, useSpeechRecognition, type RecognitionNotice } from '@/hooks/use-speech-recognition'
import { cn } from '@/lib/utils'
import {
  markMicExplained,
  setInputMode,
  useAutoSend,
  useInputMode,
  useSpeechLang,
  wasMicExplained,
} from '@/lib/voice-settings'
import type { CorePhase } from './turn-core'

interface ComposerProps {
  phase: CorePhase
  /** The API's limit for one message. */
  maxLength: number
  draft: string
  onDraftChange: (text: string) => void
  /** The page stops the coach's voice and moves to "recording". */
  onRecordStart: () => void
  /** A recording ended; the page decides whether to send at once (auto-send) or review. */
  onRecordStop: (text: string, speakingSeconds: number) => void
  onSend: (text: string, speakingSeconds?: number) => void
  /** No more messages allowed (the 30-message limit). */
  disabled?: boolean
}

const NOTICES: Partial<Record<Exclude<RecognitionNotice, null>, string>> = {
  'no-speech': 'We didn’t hear anything. Check your microphone and try again.',
  'max-length': 'That’s the longest message we can take. Send it, then keep going.',
  error: 'Voice input stopped unexpectedly. Try again, or type instead.',
}

/**
 * Push-to-talk input: tap the coral mic (or press Space) to speak, tap again to stop. With auto-send on the
 * message goes straight away; otherwise it can be edited first. Typing is always one tap away.
 */
export function Composer({
  phase,
  draft,
  onDraftChange,
  onRecordStart,
  onRecordStop,
  onSend,
  disabled = false,
  maxLength,
}: ComposerProps) {
  const lang = useSpeechLang()
  const preferredMode = useInputMode()
  const autoSend = useAutoSend()
  const [explainerOpen, setExplainerOpen] = useState(false)
  // Text already in the input when a recording starts; speech is added after it
  const base = useRef('')
  const spoken = useRef('')
  // Speaking time of the voice parts of the current message
  const seconds = useRef(0)

  const recognition = useSpeechRecognition({
    lang,
    onFinalTranscript: (text) => {
      spoken.current = text
    },
    onEnd: (total) => {
      seconds.current = total
      onRecordStop(joinText(base.current, spoken.current), total)
    },
  })
  const { supported, listening, status, notice, interimTranscript, finalTranscript } = recognition
  const mode = supported ? preferredMode : 'type'
  const busy = phase === 'sending' || phase === 'ending'
  const canRecord = !busy && !disabled && status !== 'denied'

  const startRecording = () => {
    base.current = draft
    spoken.current = ''
    onRecordStart()
    recognition.start()
  }

  const toggleMic = () => {
    if (listening) {
      recognition.stop()
      return
    }
    if (!canRecord) return
    if (!wasMicExplained()) {
      setExplainerOpen(true)
      return
    }
    startRecording()
  }

  const send = () => {
    const text = draft.trim()
    if (!text || busy || disabled) return
    // Voice parts of this message count for words per minute; a typed message has none
    const voiceSeconds = seconds.current > 0 ? Math.min(600, seconds.current) : undefined
    onSend(text, voiceSeconds)
    seconds.current = 0
    recognition.reset()
  }

  // A recording that stops by itself with auto-send on is sent by the page; reset our counters with it
  useEffect(() => {
    if (phase === 'sending') {
      seconds.current = 0
      recognition.reset()
    }
    // recognition.reset is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // Space toggles the mic, except while typing or on a focused control (Space presses buttons there)
  const toggleRef = useRef(toggleMic)
  useEffect(() => {
    toggleRef.current = toggleMic
  })
  useEffect(() => {
    if (mode !== 'voice') return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      const target = event.target as HTMLElement | null
      if (
        target?.closest(
          'input, textarea, select, button, a, [role="button"], [role="menuitem"], [contenteditable="true"]',
        )
      )
        return
      if (document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      toggleRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode])

  const onTextKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }

  const tooLong = draft.trim().length > maxLength
  const counter = draft.length > maxLength * 0.8 && (
    <span className={cn('text-data text-xs', tooLong ? 'text-danger' : 'text-subtle-foreground')}>
      {draft.trim().length} / {maxLength}
    </span>
  )

  if (mode === 'type') {
    return (
      <div className="flex flex-col gap-2">
        {!supported && (
          <p className="text-xs text-muted-foreground">
            Voice input isn’t available in this browser. Type here, or use Chrome, Edge or Safari to speak.
          </p>
        )}
        <div className="flex items-end gap-2">
          <label htmlFor="conversation-input" className="sr-only">
            Your message
          </label>
          <Textarea
            id="conversation-input"
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={onTextKey}
            placeholder={
              disabled ? 'This conversation is full. End it to see your scores.' : 'Type your reply…'
            }
            disabled={disabled || phase === 'ending'}
            className="max-h-40 min-h-12 resize-none"
            rows={1}
          />
          <Button
            size="icon"
            className="size-12 shrink-0"
            onClick={send}
            disabled={!draft.trim() || busy || disabled || tooLong}
            aria-label="Send"
          >
            <Send />
          </Button>
        </div>
        <div className="flex items-center justify-between gap-3">
          {supported ? (
            <Button variant="link" size="sm" className="px-0" onClick={() => setInputMode('voice')}>
              <Mic aria-hidden="true" /> Speak instead
            </Button>
          ) : (
            <span />
          )}
          {counter || (
            <span className="text-xs text-subtle-foreground">Enter to send · Shift+Enter for a new line</span>
          )}
        </div>
      </div>
    )
  }

  const reviewing = phase === 'review' || (!listening && draft.trim().length > 0)
  return (
    <div className="flex flex-col gap-3">
      {status === 'denied' ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Your browser blocked the microphone. Allow it from the address bar, or type instead.
        </p>
      ) : (
        notice &&
        NOTICES[notice] && (
          <p role="status" className="rounded-xl bg-info-soft px-3.5 py-2.5 text-sm text-info">
            {NOTICES[notice]}
          </p>
        )
      )}

      {listening && (
        <p
          className="min-h-12 rounded-xl border border-coral/50 bg-surface px-3.5 py-3 text-sm ring-3 ring-coral/15"
          aria-live="polite"
        >
          {draft || finalTranscript || interimTranscript ? (
            <>
              {joinText(draft, finalTranscript)}{' '}
              <span className="text-subtle-foreground">{interimTranscript}</span>
            </>
          ) : (
            <span className="text-subtle-foreground">Listening… start speaking</span>
          )}
        </p>
      )}

      {!listening && reviewing && (
        <div className="flex items-end gap-2">
          <label htmlFor="conversation-review" className="sr-only">
            Your message
          </label>
          <Textarea
            id="conversation-review"
            value={draft}
            onChange={(event) => onDraftChange(event.target.value)}
            onKeyDown={onTextKey}
            className="max-h-40 min-h-12 resize-none"
            rows={2}
          />
          <Button
            size="icon"
            className="size-12 shrink-0"
            onClick={send}
            disabled={!draft.trim() || busy || disabled || tooLong}
            aria-label="Send"
          >
            <Send />
          </Button>
        </div>
      )}

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <Button
          variant="link"
          size="sm"
          className="justify-self-start px-0"
          onClick={() => setInputMode('type')}
        >
          <Keyboard aria-hidden="true" /> Type instead
        </Button>
        <Button
          variant={listening ? 'outline' : 'coral'}
          className="size-16 rounded-full [&_svg:not([class*='size-'])]:size-6"
          onClick={toggleMic}
          disabled={!listening && !canRecord}
          aria-pressed={listening}
          aria-label={listening ? 'Stop recording' : 'Start recording'}
          aria-keyshortcuts="Space"
        >
          {listening ? <Square className="fill-current" /> : <Mic />}
        </Button>
        <span className="justify-self-end text-right text-xs text-subtle-foreground">
          {counter ||
            (listening
              ? 'Tap to stop'
              : reviewing
                ? autoSend
                  ? 'Edit, then send'
                  : 'Review, then send'
                : 'Tap or press Space')}
        </span>
      </div>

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
          setInputMode('type')
        }}
      />
    </div>
  )
}
