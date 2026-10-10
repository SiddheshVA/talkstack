import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { User } from '@/api/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { useAuth } from '@/features/auth/auth-provider'
import { InterviewHistory } from '@/features/interview/interview-history'
import { InterviewResultsView } from '@/features/interview/interview-results'
import { InterviewSetupForm } from '@/features/interview/interview-setup'
import { InterviewView } from '@/features/interview/interview-view'
import { useInterview } from '@/features/interview/use-interview'

export function InterviewPage() {
  const { user } = useAuth()
  return user ? <InterviewFlow key={user.id} user={user} /> : null
}

function InterviewFlow({ user }: { user: User }) {
  const interview = useInterview(user)
  const { screen, state } = interview
  // The streak before the interview, for "6 -> 7 days" in the results
  useQuery({ queryKey: queryKeys.dashboardSummary, queryFn: ({ signal }) => dashboardApi.summary(signal) })

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (screen.kind === 'active' || screen.kind === 'scoring') &&
      currentLocation.pathname !== nextLocation.pathname &&
      nextLocation.pathname !== '/login',
  )

  // Back to the top for each new screen, question and feedback card
  const showingFeedback = state.phase === 'feedback'
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [screen.kind, state.answers.length, showingFeedback])

  return (
    <>
      {screen.kind === 'setup' && (
        <div className="flex flex-col gap-10">
          <InterviewSetupForm
            starting={interview.starting}
            error={interview.startError}
            onStart={(request) => void interview.start(request)}
          />
          <InterviewHistory />
        </div>
      )}

      {screen.kind === 'restoring' && <CenteredOrb title="Picking up where you left off…" />}

      {screen.kind === 'active' && (
        <InterviewView
          state={state}
          dispatch={interview.dispatch}
          startedAt={interview.startedAt}
          coachSpeaking={interview.coachSpeaking}
          voiceSupported={interview.voiceSupported}
          onSend={(text, seconds) => void interview.send(text, seconds)}
          onNext={interview.next}
          onReplay={interview.replay}
          onStopSpeaking={interview.stopSpeaking}
          onSpeakText={interview.speakText}
          onEnd={() => void interview.end()}
        />
      )}

      {screen.kind === 'scoring' && (
        <CenteredOrb
          title="Scoring your interview…"
          text="Every answer gets a score and notes, plus three tips for next time. This takes a few seconds."
        />
      )}

      {screen.kind === 'results' && (
        <InterviewResultsView
          data={screen.data}
          onTryAnother={interview.backToSetup}
          speaking={interview.coachSpeaking}
          onSpeak={interview.speakText}
          onStop={interview.stopSpeaking}
        />
      )}

      <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave the interview?</DialogTitle>
            <DialogDescription>
              It stays open for 30 minutes, so you can come back and carry on. After that it’s scored with the
              answers you’ve given.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              Keep going
            </Button>
            <Button onClick={() => blocker.proceed?.()}>Leave for now</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function CenteredOrb({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 py-16 text-center" role="status">
      <VoiceOrb state="thinking" size={180} label={title} />
      <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
      {text && <p className="text-muted-foreground">{text}</p>}
    </div>
  )
}
