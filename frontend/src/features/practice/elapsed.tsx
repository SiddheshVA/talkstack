import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/** m:ss since `since` (epoch ms), updated every second; coral after `warnAfterMinutes`. */
export function Elapsed({ since, warnAfterMinutes = 30 }: { since: number; warnAfterMinutes?: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const total = Math.max(0, Math.floor((now - since) / 1000))
  const minutes = Math.floor(total / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return (
    <span className={cn(minutes >= warnAfterMinutes && 'text-coral-strong')}>
      <span className="sr-only">Time: </span>
      {minutes}:{seconds}
    </span>
  )
}
