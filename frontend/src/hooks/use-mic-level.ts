import { useCallback, useEffect, useRef, useState } from 'react'

type MicStatus = 'off' | 'starting' | 'on' | 'denied' | 'unsupported'

/** Live microphone loudness (0-1) from the Web Audio API. Nothing is recorded or sent anywhere. */
export function useMicLevel() {
  const [status, setStatus] = useState<MicStatus>('off')
  const [level, setLevel] = useState(0)
  const cleanup = useRef<(() => void) | null>(null)

  const stop = useCallback(() => {
    cleanup.current?.()
    cleanup.current = null
    setLevel(0)
    setStatus('off')
  }, [])

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('unsupported')
      return
    }
    setStatus('starting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const context = new AudioContext()
      const analyser = context.createAnalyser()
      analyser.fftSize = 512
      context.createMediaStreamSource(stream).connect(analyser)
      const samples = new Uint8Array(analyser.fftSize)
      let frame = 0

      const tick = () => {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (const sample of samples) sum += ((sample - 128) / 128) ** 2
        const rms = Math.sqrt(sum / samples.length)
        setLevel(Math.min(1, rms * 4))
        frame = requestAnimationFrame(tick)
      }
      tick()

      cleanup.current = () => {
        cancelAnimationFrame(frame)
        stream.getTracks().forEach((track) => track.stop())
        void context.close()
      }
      setStatus('on')
    } catch {
      setStatus('denied')
    }
  }, [])

  useEffect(() => () => cleanup.current?.(), [])

  return { status, level, start, stop }
}
