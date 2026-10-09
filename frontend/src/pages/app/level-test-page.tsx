import { useEffect } from 'react'
import { useBlocker, useLocation } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { dashboardApi, levelTestApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { LevelTestQuestion as Question, User } from '@/api/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/auth-provider'
import { LevelTestAnalysing } from '@/features/level-test/level-test-analysing'
import { LevelTestIntro } from '@/features/level-test/level-test-intro'
import { LevelTestQuestion } from '@/features/level-test/level-test-question'
import { LevelTestResult } from '@/features/level-test/level-test-result'
import { useLevelTest } from '@/features/level-test/use-level-test'
import { useSpeechSynthesis } from '@/hooks/use-speech-synthesis'
import { useReadAloud, useSpeechLang } from '@/lib/voice-settings'

export function LevelTestPage() {
  const { user } = useAuth()
  // The app shell only renders for a signed-in user; the key resets the flow if the account changes
  return user ? <LevelTestFlow key={user.id} user={user} /> : null
}

function LevelTestFlow({ user }: { user: User }) {
  const flow = useLevelTest(user.id)
  const readAloud = useReadAloud()
  const lang = useSpeechLang()
  // First test: no level yet, so read at an intermediate pace
  const tts = useSpeechSynthesis({ level: user.currentLevel ?? 'B1', lang })
  const summary = useQuery({
    queryKey: queryKeys.dashboardSummary,
    queryFn: ({ signal }) => dashboardApi.summary(signal),
  })
  const history = useQuery({
    queryKey: queryKeys.levelTestHistory,
    queryFn: ({ signal }) => levelTestApi.history(signal),
  })

  const { phase, progress } = flow
  // Sent here from a practice page that needs a level (e.g. Daily Words answered 409)
  const notice = (useLocation().state as { notice?: string } | null)?.notice
  const firstTest = !user.currentLevel

  // Leaving with unsent answers asks first (logout and session expiry are not blocked)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      phase === 'question' &&
      currentLocation.pathname !== nextLocation.pathname &&
      nextLocation.pathname !== '/login',
  )

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [phase])

  // Speech only starts from a click (browsers block audio that starts on its own)
  const readQuestion = (question: Question | undefined) => {
    if (readAloud && question) tts.speak(question.text)
  }

  const start = async () => {
    const questions = await flow.begin(history.data?.length ?? 0)
    readQuestion(questions?.[0])
  }

  const goTo = (index: number) => {
    tts.stop()
    flow.goTo(index)
    readQuestion(progress?.questions[index])
  }

  const next = () => {
    if (!progress) return
    if (progress.index === progress.questions.length - 1) {
      tts.stop()
      void flow.submit()
    } else {
      goTo(progress.index + 1)
    }
  }

  return (
    <>
      {phase === 'intro' && (
        <LevelTestIntro
          firstTest={firstTest}
          recheckDue={summary.data?.levelRecheckDue ?? false}
          history={history.data}
          historyLoading={history.isPending}
          starting={flow.starting}
          startError={flow.startError}
          notice={
            notice === 'daily-words'
              ? 'Daily words are picked for your level, so let’s find it first. It takes about five minutes.'
              : undefined
          }
          onStart={() => void start()}
        />
      )}
      {phase === 'question' && progress && (
        <LevelTestQuestion
          progress={progress}
          readAloud={readAloud}
          ttsSupported={tts.supported}
          coachSpeaking={tts.speaking}
          onReplay={() => tts.speak(progress.questions[progress.index]?.text ?? '')}
          onStopSpeaking={tts.stop}
          onAnswer={flow.setAnswer}
          onBack={() => goTo(progress.index - 1)}
          onNext={next}
        />
      )}
      {phase === 'analysing' && (
        <LevelTestAnalysing
          error={flow.submitError}
          onRetry={() => void flow.submit()}
          onBack={flow.backToAnswers}
        />
      )}
      {phase === 'result' && flow.result && <LevelTestResult result={flow.result} />}

      <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave the level test?</DialogTitle>
            <DialogDescription>
              Your answers stay saved in this tab, so you can pick up where you left off when you come back.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              Keep going
            </Button>
            <Button
              onClick={() => {
                tts.stop()
                blocker.proceed?.()
              }}
            >
              Leave for now
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
