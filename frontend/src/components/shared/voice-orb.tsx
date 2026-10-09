import { motion, useReducedMotion, type Transition } from 'framer-motion'
import { cn } from '@/lib/utils'

/** listening = the user is speaking (coral). speaking = the AI coach is speaking (teal). */
export type VoiceOrbState = 'idle' | 'listening' | 'thinking' | 'speaking'

const STATE_LABELS: Record<VoiceOrbState, string> = {
  idle: 'Ready. Tap the microphone to speak.',
  listening: 'Listening to you',
  thinking: 'Thinking',
  speaking: 'Coach is speaking',
}

/** Single-hue gradients only: depth without a "purple gradient" look. */
const LOOKS: Record<VoiceOrbState, { core: string; halo: string; glow: string }> = {
  // Resting: ink (cream in dark mode) warmed with a touch of coral, so it reads as alive, not a plain ball
  idle: {
    core: 'radial-gradient(circle at 34% 28%, color-mix(in oklab, color-mix(in oklab, var(--foreground) 70%, var(--background)) 80%, var(--coral)) 0%, color-mix(in oklab, var(--foreground) 93%, var(--coral)) 60%, var(--foreground) 100%)',
    halo: 'color-mix(in oklab, var(--coral) 13%, transparent)',
    glow: 'color-mix(in oklab, var(--coral) 9%, transparent)',
  },
  listening: {
    core: 'radial-gradient(circle at 34% 28%, var(--coral-hover) 0%, var(--coral) 48%, var(--coral-strong) 100%)',
    halo: 'color-mix(in oklab, var(--coral) 32%, transparent)',
    glow: 'color-mix(in oklab, var(--coral) 26%, transparent)',
  },
  thinking: {
    core: 'radial-gradient(circle at 34% 28%, color-mix(in oklab, var(--foreground) 72%, var(--background)) 0%, var(--foreground) 62%)',
    halo: 'color-mix(in oklab, var(--teal) 18%, transparent)',
    glow: 'color-mix(in oklab, var(--teal) 12%, transparent)',
  },
  speaking: {
    core: 'radial-gradient(circle at 34% 28%, color-mix(in oklab, var(--teal) 70%, white) 0%, var(--teal) 50%, var(--teal-strong) 100%)',
    halo: 'color-mix(in oklab, var(--teal) 30%, transparent)',
    glow: 'color-mix(in oklab, var(--teal) 24%, transparent)',
  },
}

const ORB_STATES = Object.keys(LOOKS) as VoiceOrbState[]

interface VoiceOrbProps {
  state: VoiceOrbState
  /** Live input level 0-1 (e.g. from a microphone analyser). Without it, active states use a gentle built-in motion. */
  level?: number
  /** Diameter in px. */
  size?: number
  /** Overrides the screen-reader status text. */
  label?: string
  className?: string
}

export function VoiceOrb({ state, level, size = 176, label, className }: VoiceOrbProps) {
  const reduceMotion = useReducedMotion() ?? false
  const look = LOOKS[state]
  const active = state === 'listening' || state === 'speaking'
  const coreSize = size * 0.58
  const statusText = label ?? STATE_LABELS[state]

  // Core scale: follows the live level when given, otherwise breathes (idle) or talks (active).
  let coreAnimate: { scale: number | number[] }
  let coreTransition: Transition
  if (reduceMotion) {
    coreAnimate = { scale: 1 }
    coreTransition = { duration: 0 }
  } else if (level !== undefined && active) {
    coreAnimate = { scale: 1 + Math.min(1, Math.max(0, level)) * 0.16 }
    coreTransition = { type: 'spring', stiffness: 420, damping: 22, mass: 0.6 }
  } else if (active) {
    coreAnimate = { scale: [1, 1.06, 0.99, 1.08, 1.01, 1] }
    coreTransition = { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
  } else {
    coreAnimate = { scale: [1, 1.035, 1] }
    coreTransition = { duration: state === 'thinking' ? 1.4 : 3.6, repeat: Infinity, ease: 'easeInOut' }
  }

  return (
    <div
      className={cn('relative grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={statusText}
      data-state={state}
    >
      <span className="sr-only" aria-live="polite">
        {statusText}
      </span>

      {/* Soft glow behind everything */}
      <span
        aria-hidden="true"
        className="absolute inset-0 rounded-full blur-2xl transition-colors duration-500"
        style={{ backgroundColor: look.glow }}
      />

      {/* Halo rings: ripple outward while someone is talking, one slow breath when idle */}
      {reduceMotion ? (
        <span
          aria-hidden="true"
          className="absolute rounded-full transition-colors duration-500"
          style={{ width: coreSize * 1.45, height: coreSize * 1.45, backgroundColor: look.halo }}
        />
      ) : active ? (
        [0, 1, 2].map((ring) => (
          <motion.span
            key={`${state}-${ring}`}
            aria-hidden="true"
            className="absolute rounded-full transition-colors duration-500"
            style={{ width: coreSize, height: coreSize, backgroundColor: look.halo }}
            initial={{ scale: 1, opacity: 0 }}
            animate={{ scale: [1, 1.72], opacity: [0.9, 0] }}
            transition={{ duration: 2.1, repeat: Infinity, delay: ring * 0.7, ease: 'easeOut' }}
          />
        ))
      ) : (
        <motion.span
          aria-hidden="true"
          className="absolute rounded-full transition-colors duration-500"
          style={{ width: coreSize * 1.4, height: coreSize * 1.4, backgroundColor: look.halo }}
          animate={{ scale: [0.94, 1.04, 0.94], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}

      {/* Thinking: a slow arc around the core */}
      {state === 'thinking' && (
        <motion.span
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            width: coreSize * 1.22,
            height: coreSize * 1.22,
            background: 'conic-gradient(from 0deg, transparent 0deg, var(--teal) 90deg, transparent 160deg)',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
            WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))',
          }}
          animate={reduceMotion ? {} : { rotate: 360 }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'linear' }}
        />
      )}

      {/* Core */}
      <motion.span
        aria-hidden="true"
        className="relative rounded-full shadow-lg"
        style={{ width: coreSize, height: coreSize }}
        animate={coreAnimate}
        transition={coreTransition}
      >
        {/* One layer per state, crossfaded (gradients cannot be interpolated) */}
        {ORB_STATES.map((layer) => (
          <span
            key={layer}
            className="absolute inset-0 rounded-full transition-opacity duration-500 ease-out-soft"
            style={{ background: LOOKS[layer].core, opacity: layer === state ? 1 : 0 }}
          />
        ))}
        {/* Soft highlight, not glass: a small matte sheen */}
        <span
          className="absolute rounded-full bg-white/18"
          style={{
            width: coreSize * 0.34,
            height: coreSize * 0.22,
            left: '20%',
            top: '16%',
            filter: 'blur(6px)',
          }}
        />
      </motion.span>
    </div>
  )
}
