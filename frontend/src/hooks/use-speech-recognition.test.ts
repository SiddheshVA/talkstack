import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { joinText, useSpeechRecognition, type Recognition } from './use-speech-recognition'

/** A scriptable stand-in for the browser's SpeechRecognition. */
class FakeRecognition implements Recognition {
  static instances: FakeRecognition[] = []
  lang = ''
  continuous = false
  interimResults = false
  maxAlternatives = 1
  onstart: Recognition['onstart'] = null
  onresult: Recognition['onresult'] = null
  onerror: Recognition['onerror'] = null
  onend: Recognition['onend'] = null
  started = false
  stopped = false

  constructor() {
    FakeRecognition.instances.push(this)
  }
  start() {
    this.started = true
    this.onstart?.()
  }
  stop() {
    this.stopped = true
    this.onend?.()
  }
  abort() {
    this.onend?.()
  }
  /** Emits results: [text, isFinal] pairs, starting at resultIndex 0. */
  emit(...results: [string, boolean][]) {
    const list = results.map(([text, isFinal]) => Object.assign([{ transcript: text }], { isFinal }))
    this.onresult?.({ resultIndex: 0, results: Object.assign(list, { length: list.length }) })
  }
  fail(error: string) {
    this.onerror?.({ error })
  }
}

const last = () => FakeRecognition.instances.at(-1)!

describe('useSpeechRecognition', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeRecognition.instances = []
    ;(window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = FakeRecognition
  })
  afterEach(() => {
    vi.useRealTimers()
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
  })

  it('reports unsupported browsers (e.g. Firefox)', () => {
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN' }))
    expect(result.current.supported).toBe(false)
    expect(result.current.status).toBe('unsupported')
    act(() => result.current.start())
    expect(result.current.status).toBe('unsupported')
  })

  it('starts with the chosen language and streams interim then final text', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-US' }))
    act(() => result.current.start())
    expect(result.current.status).toBe('listening')
    expect(last().lang).toBe('en-US')
    expect(last().continuous).toBe(true)
    expect(last().interimResults).toBe(true)

    act(() => last().emit(['I work as a', false]))
    expect(result.current.interimTranscript).toBe('I work as a')
    expect(result.current.finalTranscript).toBe('')

    act(() => last().emit(['I work as a backend developer', true]))
    expect(result.current.finalTranscript).toBe('I work as a backend developer')
    expect(result.current.interimTranscript).toBe('')

    act(() => result.current.stop())
    expect(result.current.status).toBe('idle')
    expect(last().stopped).toBe(true)
  })

  it('measures speaking time from the first to the last heard word', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN' }))
    act(() => result.current.start())
    act(() => vi.advanceTimersByTime(2000)) // silence before speaking is not counted
    act(() => last().emit(['Hello', false]))
    act(() => vi.advanceTimersByTime(4000))
    act(() => last().emit(['Hello everyone', true]))
    act(() => result.current.stop())
    expect(result.current.speakingSeconds).toBe(4)

    // A second recording adds up until reset()
    act(() => result.current.start())
    act(() => last().emit(['More', false]))
    act(() => vi.advanceTimersByTime(3000))
    act(() => last().emit(['More words', true]))
    act(() => result.current.stop())
    expect(result.current.speakingSeconds).toBe(7)
    act(() => result.current.reset())
    expect(result.current.speakingSeconds).toBe(0)
  })

  it('handles a blocked microphone', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN' }))
    act(() => result.current.start())
    act(() => {
      last().fail('not-allowed')
      last().onend?.()
    })
    expect(result.current.status).toBe('denied')
    expect(FakeRecognition.instances).toHaveLength(1) // no restart
  })

  it('stops with a no-speech notice when nothing is heard', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN', silenceTimeoutMs: 5000 }))
    act(() => result.current.start())
    act(() => vi.advanceTimersByTime(5000))
    expect(result.current.status).toBe('idle')
    expect(result.current.notice).toBe('no-speech')
  })

  it('auto-stops after a long silence once the user has spoken', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN', silenceTimeoutMs: 5000 }))
    act(() => result.current.start())
    act(() => last().emit(['That is all', true]))
    act(() => vi.advanceTimersByTime(4900))
    expect(result.current.status).toBe('listening')
    act(() => vi.advanceTimersByTime(200))
    expect(result.current.status).toBe('idle')
    expect(result.current.notice).toBe('silence')
    expect(result.current.finalTranscript).toBe('That is all')
  })

  it('keeps one recording going when the browser ends a segment by itself', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN' }))
    act(() => result.current.start())
    act(() => last().emit(['First part', true]))
    act(() => last().onend?.()) // Chrome stops after a pause
    expect(FakeRecognition.instances).toHaveLength(2)
    expect(result.current.status).toBe('listening')
    act(() => last().emit(['second part', true]))
    expect(result.current.finalTranscript).toBe('First part second part')
  })

  it('stops at the length limit', () => {
    const { result } = renderHook(() =>
      useSpeechRecognition({ lang: 'en-IN', maxSeconds: 10, silenceTimeoutMs: 60_000 }),
    )
    act(() => result.current.start())
    act(() => last().emit(['talking', false]))
    act(() => vi.advanceTimersByTime(10_000))
    expect(result.current.status).toBe('idle')
    expect(result.current.notice).toBe('max-length')
  })

  it('surfaces other errors without restarting', () => {
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN' }))
    act(() => result.current.start())
    act(() => {
      last().fail('network')
      last().onend?.()
    })
    expect(result.current.notice).toBe('error')
    expect(result.current.status).toBe('idle')
    expect(FakeRecognition.instances).toHaveLength(1)
  })
})

describe('joinText', () => {
  it('joins with a single space and ignores blanks', () => {
    expect(joinText('Hello ', ' world')).toBe('Hello world')
    expect(joinText('', 'world')).toBe('world')
    expect(joinText('Hello', '  ')).toBe('Hello')
  })
})

describe('useSpeechRecognition callbacks', () => {
  beforeEach(() => {
    FakeRecognition.instances = []
    ;(window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = FakeRecognition
  })
  afterEach(() => {
    delete (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
  })

  it('reports finished phrases and the end of a recording', () => {
    const onFinalTranscript = vi.fn()
    const onEnd = vi.fn()
    const { result } = renderHook(() => useSpeechRecognition({ lang: 'en-IN', onFinalTranscript, onEnd }))
    act(() => result.current.start())
    act(() => last().emit(['still talking', false]))
    expect(onFinalTranscript).not.toHaveBeenCalled()
    act(() => last().emit(['Done talking', true]))
    expect(onFinalTranscript).toHaveBeenLastCalledWith('Done talking')
    act(() => result.current.stop())
    expect(onEnd).toHaveBeenCalledOnce()
    expect(onEnd).toHaveBeenCalledWith(1) // any heard speech counts as at least one second
  })
})
