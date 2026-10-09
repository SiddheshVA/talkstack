import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/shared/logo'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { CorrectionCard } from '@/components/shared/correction-card'

interface AuthLayoutProps {
  title: string
  description: ReactNode
  children: ReactNode
  footer: ReactNode
}

export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-8 lg:px-12">
        <Link to="/" className="w-fit rounded-lg" aria-label="TalkStack home">
          <Logo />
        </Link>
        <main className="flex flex-1 items-start justify-center pt-12 pb-10 sm:items-center sm:py-10">
          <div className="flex w-full max-w-sm flex-col gap-8">
            <div className="flex flex-col gap-2">
              <h1 className="text-3xl font-semibold sm:text-4xl">{title}</h1>
              <p className="text-muted-foreground">{description}</p>
            </div>
            {children}
            <p className="text-sm text-muted-foreground">{footer}</p>
          </div>
        </main>
      </div>

      <aside
        className="paper-grid relative hidden overflow-hidden border-l border-border bg-surface-muted lg:flex lg:flex-col lg:items-center lg:justify-center lg:gap-10 lg:p-12"
        aria-label="What a TalkStack session looks like"
      >
        <VoiceOrb state="speaking" size={220} label="Example: the coach is speaking" />
        <div className="flex w-full max-w-md flex-col gap-4">
          <p className="text-center font-heading text-2xl leading-snug font-medium text-balance">
            “Walk me through how you’d debug a slow API endpoint.”
          </p>
          <CorrectionCard
            original="First I will checking the logs for the slow requests."
            corrected="First, I’d check the logs for the slow requests."
            note="Use “I’d” + the base verb for a plan."
          />
        </div>
      </aside>
    </div>
  )
}
