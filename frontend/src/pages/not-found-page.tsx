import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/shared/logo'
import { VoiceOrb } from '@/components/shared/voice-orb'

export function NotFoundPage() {
  return (
    <div className="paper-grid flex min-h-dvh flex-col bg-background px-4 py-6 sm:px-8">
      <Link to="/" className="w-fit rounded-lg" aria-label="TalkStack home">
        <Logo />
      </Link>
      <main className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
        <VoiceOrb state="idle" size={140} label="Nothing to hear here" />
        <p className="text-data text-sm font-medium text-coral-strong">404</p>
        <h1 className="max-w-md text-4xl font-semibold sm:text-5xl">We couldn’t find that page</h1>
        <p className="max-w-sm text-muted-foreground">The link may be old, or the page may have moved.</p>
        <Button asChild size="lg">
          <Link to="/">Back to home</Link>
        </Button>
      </main>
    </div>
  )
}
