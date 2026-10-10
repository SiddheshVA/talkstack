import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, RotateCw } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { interviewApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/shared/empty-state'
import { useAuth } from '@/features/auth/auth-provider'
import { interviewSubtitle } from '@/features/interview/options'
import { InterviewResultsView } from '@/features/interview/interview-results'
import { resultsFromDetail } from '@/features/interview/use-interview'
import { Transcript } from '@/features/practice/transcript'
import { interviewReducer, initialInterview } from '@/features/interview/interview-machine'
import { useSpeechSynthesis } from '@/hooks/use-speech-synthesis'
import { useSpeechLang } from '@/lib/voice-settings'

/** A past interview, read-only: the full review (MOCK reveals everything once it has ended). */
export function InterviewDetailPage() {
  const id = Number(useParams().sessionId)
  const { user } = useAuth()
  const lang = useSpeechLang()
  const tts = useSpeechSynthesis({ level: user?.currentLevel ?? 'B1', lang })
  const detail = useQuery({
    queryKey: queryKeys.interview(id),
    queryFn: ({ signal }) => interviewApi.get(id, signal),
    enabled: Number.isFinite(id),
  })

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-3 w-fit">
      <Link to="/app/interview">
        <ArrowLeft aria-hidden="true" /> All interviews
      </Link>
    </Button>
  )

  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading the interview">
        {back}
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    )
  }
  if (detail.isError) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState
          icon={RotateCw}
          title="This interview didn’t load"
          description={detail.error.message}
          action={<Button onClick={() => void detail.refetch()}>Try again</Button>}
        />
      </div>
    )
  }

  const { session } = detail.data
  if (!session.ended) {
    // Still open (a MOCK interview hides its evaluations until the end): just the transcript
    const state = interviewReducer(initialInterview(), { type: 'restored', detail: detail.data })
    return (
      <div className="flex flex-col gap-5">
        {back}
        <header className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold">{session.role}</h1>
            <Badge>Still open</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{interviewSubtitle(session)}</p>
        </header>
        <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
          <Transcript
            messages={state.messages}
            turns={state.answers}
            highlighted={null}
            aiLabel="Interviewer"
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {back}
      <InterviewResultsView
        data={resultsFromDetail(detail.data)}
        readOnly
        speaking={tts.speaking}
        onSpeak={(text) => tts.speak(text)}
        onStop={tts.stop}
      />
    </div>
  )
}
