import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/*
 * Web Speech API speech-to-text (Chrome, Edge, Safari; not Firefox). The browser does the recognition; in
 * Chrome the audio goes to Google's speech service, and TalkStack only ever receives the text.
 */

// Minimal typings: SpeechRecognition is not in TypeScript's DOM library
interface RecognitionAlternative {
  transcript: string
}
interface RecognitionResult {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: RecognitionAlternative
}
export interface RecognitionResultEvent {
  readonly resultIndex: number
  readonly results: { readonly length: number; [index: number]: RecognitionResult }
}
export interface RecognitionErrorEvent {
  readonly error: string
}
export interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onresult: ((event: RecognitionResultEvent) => void) | null
  onerror: ((event: RecognitionErrorEvent) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionConstructor = new () => Recognition

export function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** idle: ready. listening: recording. denied: microphone blocked. unsupported: no Web Speech API (Firefox). */
export type RecognitionStatus = 'idle' | 'listening' | 'denied' | 'unsupported'

/** Why the last recording ended on its own: nothing heard, a long pause, the length limit, or a failure. */
export type RecognitionNotice = 'no-speech' | 'silence' | 'max-length' | 'error' | null

interface Options {
  /** BCP 47 tag, e.g. en-IN. */
  lang: string
  /** Stops after this long without new words (default 7 s). */
  silenceTimeoutMs?: number
  /** Stops a single recording after this many seconds (the API accepts up to 600 per answer). */
  maxSeconds?: number
  /** Called with the recording's full final text whenever a phrase is finished. */
  onFinalTranscript?: (text: string) => void
  /** Called when a recording ends (stopped by the user or by itself) with the total speaking seconds. */
  onEnd?: (speakingSeconds: number) => void
}

export function useSpeechRecognition({
  lang,
  silenceTimeoutMs = 7000,
  maxSeconds = 600,
  onFinalTranscript,
  onEnd,
}: Options) {
  const [supported] = useState(() => getRecognitionConstructor() !== null)
  const [status, setStatus] = useState<RecognitionStatus>(supported ? 'idle' : 'unsupported')
  const [notice, setNotice] = useState<RecognitionNotice>(null)
  /** Final text of the current recording (finished phrases). */
  const [finalTranscript, setFinalTranscript] = useState('')
  /** The phrase being spoken right now; it may still change. */
  const [interimTranscript, setInterimTranscript] = useState('')
  /** Seconds of actual speech since the last reset(), across recordings. */
  const [speakingSeconds, setSpeakingSeconds] = useState(0)

  const recognition = useRef<Recognition | null>(null)
  const wantListening = useRef(false)
  const finals = useRef('')
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const maxTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heardInRecording = useRef(false)
  // Speech time: from the first heard word to the last one, per browser segment
  const segmentFirstHeard = useRef<number | null>(null)
  const segmentLastHeard = useRef<number | null>(null)
  const spokenMs = useRef(0)
  // Lets a segment's onend start the next segment (a callback can't reference itself)
  const continueRecording = useRef<() => void>(() => {})
  const callbacks = useRef({ onFinalTranscript, onEnd })
  useLayoutEffect(() => {
    callbacks.current = { onFinalTranscript, onEnd }
  })

  const clearTimers = () => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current)
    if (maxTimer.current) clearTimeout(maxTimer.current)
    silenceTimer.current = null
    maxTimer.current = null
  }

  const stopWith = useCallback((reason: RecognitionNotice) => {
    wantListening.current = false
    clearTimers()
    if (reason) setNotice(reason)
    recognition.current?.stop()
  }, [])

  const armSilenceTimer = useCallback(() => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current)
    silenceTimer.current = setTimeout(
      () => stopWith(heardInRecording.current ? 'silence' : 'no-speech'),
      silenceTimeoutMs,
    )
  }, [silenceTimeoutMs, stopWith])

  const closeSegment = () => {
    if (segmentFirstHeard.current !== null && segmentLastHeard.current !== null) {
      // At least one second for any speech heard (the API's minimum)
      spokenMs.current += Math.max(1000, segmentLastHeard.current - segmentFirstHeard.current)
      setSpeakingSeconds(Math.round(spokenMs.current / 1000))
    }
    segmentFirstHeard.current = null
    segmentLastHeard.current = null
  }

  const startSegment = useCallback(() => {
    const Constructor = getRecognitionConstructor()
    if (!Constructor) return
    const instance = new Constructor()
    instance.lang = lang
    instance.continuous = true
    instance.interimResults = true
    instance.maxAlternatives = 1

    instance.onstart = () => setStatus('listening')
    instance.onresult = (event) => {
      const now = Date.now()
      segmentFirstHeard.current ??= now
      segmentLastHeard.current = now
      heardInRecording.current = true
      let interim = ''
      const before = finals.current
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result?.[0]?.transcript ?? ''
        if (result?.isFinal) finals.current = joinText(finals.current, text)
        else interim += text
      }
      if (finals.current !== before) callbacks.current.onFinalTranscript?.(finals.current)
      setFinalTranscript(finals.current)
      setInterimTranscript(interim.trim())
      armSilenceTimer()
    }
    instance.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        wantListening.current = false
        clearTimers()
        setStatus('denied')
      } else if (event.error === 'no-speech') {
        // Chrome gives up after a few quiet seconds; keep going unless our own timer decides to stop
        if (!wantListening.current) setNotice(heardInRecording.current ? null : 'no-speech')
      } else if (event.error !== 'aborted') {
        wantListening.current = false
        clearTimers()
        setNotice('error')
      }
    }
    instance.onend = () => {
      closeSegment()
      if (wantListening.current) {
        // The browser ended the segment by itself (a pause, a network hiccup): continue the same recording
        try {
          continueRecording.current()
          return
        } catch {
          wantListening.current = false
        }
      }
      clearTimers()
      setInterimTranscript('')
      setStatus((current) => (current === 'denied' ? 'denied' : 'idle'))
      recognition.current = null
      callbacks.current.onEnd?.(Math.round(spokenMs.current / 1000))
    }
    recognition.current = instance
    instance.start()
  }, [lang, armSilenceTimer])

  useLayoutEffect(() => {
    continueRecording.current = startSegment
  }, [startSegment])

  const start = useCallback(() => {
    if (!supported) {
      setStatus('unsupported')
      return
    }
    if (wantListening.current) return
    wantListening.current = true
    finals.current = ''
    heardInRecording.current = false
    setFinalTranscript('')
    setInterimTranscript('')
    setNotice(null)
    setStatus('listening')
    armSilenceTimer()
    maxTimer.current = setTimeout(() => stopWith('max-length'), maxSeconds * 1000)
    try {
      startSegment()
    } catch {
      wantListening.current = false
      clearTimers()
      setStatus('idle')
      setNotice('error')
    }
  }, [supported, armSilenceTimer, maxSeconds, startSegment, stopWith])

  /** Stops listening; the last phrase is still delivered as final text. */
  const stop = useCallback(() => stopWith(null), [stopWith])

  /** Clears transcripts, notices and the speaking time (e.g. for the next answer). */
  const reset = useCallback(() => {
    finals.current = ''
    spokenMs.current = 0
    setFinalTranscript('')
    setInterimTranscript('')
    setSpeakingSeconds(0)
    setNotice(null)
  }, [])

  useEffect(
    () => () => {
      wantListening.current = false
      clearTimers()
      recognition.current?.abort()
    },
    [],
  )

  return {
    supported,
    status,
    listening: status === 'listening',
    notice,
    finalTranscript,
    interimTranscript,
    speakingSeconds,
    start,
    stop,
    reset,
  }
}

/** Joins two pieces of recognised text with one space. */
export function joinText(a: string, b: string) {
  const left = a.trim()
  const right = b.trim()
  if (!left) return right
  if (!right) return left
  return `${left} ${right}`
}
