import { useState } from 'react'
import { Link } from 'react-router'
import { Mic, MicOff, Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/shared/logo'
import { VoiceOrb, type VoiceOrbState } from '@/components/shared/voice-orb'
import { useMicLevel } from '@/hooks/use-mic-level'
import { useTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

const STATES: { state: VoiceOrbState; label: string; text: string }[] = [
  { state: 'idle', label: 'Idle', text: 'Waiting. A slow breath shows it is ready.' },
  { state: 'listening', label: 'You speak', text: 'Coral, rippling with your voice.' },
  { state: 'thinking', label: 'Thinking', text: 'A teal arc while the coach prepares a reply.' },
  { state: 'speaking', label: 'Coach speaks', text: 'Teal, rippling while the coach talks.' },
]

/** Design demo for the voice orb (route /dev/orb). */
export function VoiceOrbDemoPage() {
  const [state, setState] = useState<VoiceOrbState>('idle')
  const mic = useMicLevel()
  const { resolvedTheme, toggleTheme } = useTheme()

  // With the mic on, the orb listens whenever there is sound
  const micState: VoiceOrbState | null =
    mic.status === 'on' ? (mic.level > 0.08 ? 'listening' : 'idle') : null
  const shownState = micState ?? state

  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="rounded-lg" aria-label="TalkStack home">
          <Logo />
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/dev">Components</Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col items-center gap-10 px-4 pt-8 pb-20 sm:px-6">
        <div className="flex max-w-xl flex-col items-center gap-3 text-center">
          <h1 className="text-4xl font-semibold sm:text-5xl">The voice orb</h1>
          <p className="text-muted-foreground">
            One shape, four states. Coral always means <strong className="text-foreground">you</strong> are
            speaking; teal means the <strong className="text-foreground">coach</strong> is. With reduced
            motion on, only the colour changes.
          </p>
        </div>

        <div className="paper-grid grid w-full place-items-center rounded-3xl border border-border bg-surface-muted py-12 sm:py-16">
          <VoiceOrb state={shownState} level={mic.status === 'on' ? mic.level : undefined} size={240} />
        </div>

        <div className="flex w-full flex-col gap-4">
          <div role="group" aria-label="Orb state" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {STATES.map((item) => {
              const selected = shownState === item.state
              return (
                <button
                  key={item.state}
                  type="button"
                  aria-pressed={selected}
                  disabled={mic.status === 'on'}
                  onClick={() => setState(item.state)}
                  className={cn(
                    'flex flex-col items-start gap-1 rounded-2xl border bg-surface p-4 text-left transition-[border-color,box-shadow] disabled:opacity-60',
                    selected ? 'border-foreground shadow-sm' : 'border-border hover:border-border-strong',
                  )}
                >
                  <span className="text-sm font-semibold">{item.label}</span>
                  <span className="text-xs text-muted-foreground">{item.text}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col items-center gap-2 pt-2">
            {mic.status === 'on' ? (
              <Button variant="outline" onClick={mic.stop}>
                <MicOff /> Stop microphone
              </Button>
            ) : (
              <Button variant="coral" onClick={() => void mic.start()} loading={mic.status === 'starting'}>
                <Mic /> Try it with your microphone
              </Button>
            )}
            <p className="text-center text-xs text-subtle-foreground" role="status">
              {mic.status === 'denied'
                ? 'Microphone access was blocked. Allow it in your browser settings to try this.'
                : mic.status === 'unsupported'
                  ? 'This browser can’t share the microphone.'
                  : mic.status === 'on'
                    ? 'Speak and the orb turns coral. Nothing is recorded.'
                    : 'Uses your microphone level only. Nothing is recorded or sent.'}
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
