import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pickVoice, useSpeechSynthesis } from './use-speech-synthesis'

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice

class FakeUtterance {
  text: string
  voice: SpeechSynthesisVoice | null = null
  lang = ''
  rate = 1
  pitch = 1
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(text: string) {
    this.text = text
  }
}

function installSpeechSynthesis(voices: SpeechSynthesisVoice[]) {
  const spoken: FakeUtterance[] = []
  const synth = {
    getVoices: () => voices,
    speak: vi.fn((utterance: FakeUtterance) => spoken.push(utterance)),
    cancel: vi.fn(() => {
      const current = spoken.at(-1)
      current?.onend?.()
    }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  Object.assign(window, { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance })
  return { synth, spoken }
}

describe('pickVoice', () => {
  const voices = [
    voice('eSpeak English', 'en-IN'),
    voice('Microsoft Heera', 'en-IN'),
    voice('Microsoft Neerja Online (Natural)', 'en-IN', false),
    voice('Google UK English Female', 'en-GB', false),
    voice('Google US English', 'en-US', false),
    voice('Google Deutsch', 'de-DE', false),
  ]

  it('prefers a natural voice in the preferred accent', () => {
    expect(pickVoice(voices, 'en-IN')?.name).toBe('Microsoft Neerja Online (Natural)')
    expect(pickVoice(voices, 'en-US')?.name).toBe('Google US English')
  })

  it('falls back to en-GB / en-US, then any English voice', () => {
    expect(pickVoice([voice('Google US English', 'en-US'), voice('Google UK English', 'en-GB')])?.lang).toBe(
      'en-GB',
    )
    expect(pickVoice([voice('Karen', 'en-AU')])?.name).toBe('Karen')
    expect(pickVoice([voice('Google Deutsch', 'de-DE')])).toBeNull()
  })

  it('avoids robotic engines when better voices exist', () => {
    expect(
      pickVoice([voice('eSpeak English', 'en-IN'), voice('Microsoft Heera', 'en-IN')], 'en-IN')?.name,
    ).toBe('Microsoft Heera')
  })
})

describe('useSpeechSynthesis', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })
  afterEach(() => {
    delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis
    delete (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance
  })

  it('reports unsupported browsers', () => {
    const { result } = renderHook(() => useSpeechSynthesis())
    expect(result.current.supported).toBe(false)
    act(() => result.current.speak('Hello'))
    expect(result.current.speaking).toBe(false)
  })

  it('speaks with the picked voice and exposes the speaking state', () => {
    const { spoken } = installSpeechSynthesis([voice('Google UK English Female', 'en-GB', false)])
    const onEnd = vi.fn()
    const { result } = renderHook(() => useSpeechSynthesis({ level: 'C1' }))
    act(() => result.current.speak('Introduce yourself.', onEnd))
    expect(result.current.speaking).toBe(true)
    expect(spoken[0]?.text).toBe('Introduce yourself.')
    expect(spoken[0]?.voice?.name).toBe('Google UK English Female')
    expect(spoken[0]?.rate).toBe(1)
    act(() => spoken[0]?.onend?.())
    expect(result.current.speaking).toBe(false)
    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('slows down for A1-B1 and uses natural speed from B2', () => {
    const { spoken } = installSpeechSynthesis([voice('Google US English', 'en-US')])
    const levels = ['A1', 'A2', 'B1', 'B2', 'C2'] as const
    for (const level of levels) {
      const { result, unmount } = renderHook(() => useSpeechSynthesis({ level }))
      act(() => result.current.speak('Hi'))
      unmount()
    }
    expect(spoken.map((u) => u.rate)).toEqual([0.8, 0.85, 0.9, 1, 1])
  })

  it('stop() silences it without calling onEnd (skip)', () => {
    const { synth } = installSpeechSynthesis([voice('Google US English', 'en-US')])
    const onEnd = vi.fn()
    const { result } = renderHook(() => useSpeechSynthesis())
    act(() => result.current.speak('A long question', onEnd))
    act(() => result.current.stop())
    expect(synth.cancel).toHaveBeenCalled()
    expect(result.current.speaking).toBe(false)
    expect(onEnd).not.toHaveBeenCalled()
  })

  it('a new speak() replaces the current one', () => {
    const { spoken } = installSpeechSynthesis([voice('Google US English', 'en-US')])
    const first = vi.fn()
    const { result } = renderHook(() => useSpeechSynthesis())
    act(() => result.current.speak('First', first))
    act(() => result.current.speak('Second'))
    expect(first).not.toHaveBeenCalled()
    expect(spoken.at(-1)?.text).toBe('Second')
    expect(result.current.speaking).toBe(true)
  })
})
