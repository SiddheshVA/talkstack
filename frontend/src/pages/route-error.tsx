import { useRouteError } from 'react-router'
import { RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/shared/logo'

/** Shown when a page fails to load or crashes, e.g. a stale chunk after a new deploy. */
export function RouteError() {
  const error = useRouteError()
  const staleChunk = error instanceof TypeError && /dynamically imported module|import/i.test(error.message)

  return (
    <div className="paper-grid flex min-h-dvh flex-col bg-background px-4 py-6 sm:px-8">
      <a href="/" className="w-fit rounded-lg" aria-label="TalkStack home">
        <Logo />
      </a>
      <main className="flex flex-1 flex-col items-center justify-center gap-5 py-12 text-center">
        <h1 className="max-w-md text-4xl font-semibold">
          {staleChunk ? 'TalkStack was updated' : 'Something went wrong'}
        </h1>
        <p className="max-w-sm text-muted-foreground">
          {staleChunk
            ? 'Reload the page to get the latest version.'
            : 'This page hit an unexpected problem. Reloading usually fixes it. Your progress is saved.'}
        </p>
        <Button size="lg" onClick={() => window.location.reload()}>
          <RotateCw aria-hidden="true" /> Reload
        </Button>
      </main>
    </div>
  )
}
