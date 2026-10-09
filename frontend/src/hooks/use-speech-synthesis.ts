import { useCallback, useEffect, useRef, useState } from 'react'
import type { CefrLevel } from '@/api/types'

/** Slower for beginners and intermediates (A1-B1), natural speed from B2. */
export const RATE_BY_LEVEL: Record<CefrLevel, number> = {
  A1: 0.8,
  A2: 0.85,
  B1: 0.9,
  B2: 1,
  C1: 1,
  C2: 1,
}

const LANG_PREFERENCE = ['en-IN', 'en-GB', 'en-US']

/**
 * Picks the most natural English voice: the preferred accent first (then en-IN, en-GB, en-US, any English),
 * and within that, cloud "Natural"/"Neural"/"Online"/Google voices over robotic local engines.
 */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  preferredLang?: string,
): SpeechSynthesisVoice | null {
  const order = preferredLang
    ? [preferredLang, ...LANG_PREFERENCE.filter((l) => l !== preferredLang)]
    : LANG_PREFERENCE
  const english = voices.filter((voice) => voice.lang.replace('_', '-').toLowerCase().startsWith('en'))
  if (english.length === 0) return null

  const score = (voice: SpeechSynthesisVoice) => {
    const lang = voice.lang.replace('_', '-').toLowerCase()
    const langIndex = order.findIndex((l) => l.toLowerCase() === lang)
    let value = langIndex === -1 ? 0 : (order.length - langIndex) * 100
    if (/natural|neural|online/i.test(voice.name)) value += 50
    if (/google/i.test(voice.name)) value += 30
    if (/espeak|robot|compact/i.test(voice.name)) value -= 80
    if (voice.localService === false) value += 5
    return value
  }
  return english.reduce((best, voice) => (score(voice) > score(best) ? voice : best))
}

interface Options {
  /** The learner's level sets the speaking rate (default B2: natural speed). */
  level?: CefrLevel | null
  /** Preferred accent, e.g. the speech-recognition setting. */
  lang?: string
}

/** Text-to-speech through the browser (Web Speech API). */
export function useSpeechSynthesis({ level, lang }: Options = {}) {
  const [supported] = useState(
    () =>
      typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
  )
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [speaking, setSpeaking] = useState(false)
  const current = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    if (!supported) return
    const synth = window.speechSynthesis
    const load = () => setVoices(synth.getVoices())
    load()
    // Chrome loads voices asynchronously
    synth.addEventListener('voiceschanged', load)
    return () => {
      synth.removeEventListener('voiceschanged', load)
      synth.cancel()
    }
  }, [supported])

  const voice = pickVoice(voices, lang)
  const rate = RATE_BY_LEVEL[level ?? 'B2']

  /** Speaks `text`, replacing anything already being spoken. */
  const speak = useCallback(
    (text: string, onEnd?: () => void) => {
      if (!supported || !text.trim()) return
      const synth = window.speechSynthesis
      current.current = null // the cancelled utterance must not report "ended" to its caller
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      if (voice) utterance.voice = voice
      utterance.lang = voice?.lang ?? lang ?? 'en-IN'
      utterance.rate = rate
      utterance.pitch = 1
      const finish = () => {
        if (current.current !== utterance) return // replaced by a newer one
        current.current = null
        setSpeaking(false)
        onEnd?.()
      }
      utterance.onend = finish
      utterance.onerror = finish
      current.current = utterance
      setSpeaking(true)
      synth.speak(utterance)
    },
    [supported, voice, lang, rate],
  )

  /** Stops speaking now (also used to skip). */
  const stop = useCallback(() => {
    if (!supported) return
    current.current = null
    window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  return { supported, speaking, voice, rate, speak, stop }
}
