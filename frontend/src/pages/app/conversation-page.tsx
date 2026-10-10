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
import { ConversationHistory } from '@/features/conversation/conversation-history'
import { ConversationStart } from '@/features/conversation/conversation-start'
import { ConversationSummaryView } from '@/features/conversation/conversation-summary'
import { ConversationView } from '@/features/conversation/conversation-view'
import { useConversation } from '@/features/conversation/use-conversation'

export function ConversationPage() {
  const { user } = useAuth()
  return user ? <ConversationFlow key={user.id} user={user} /> : null
}

function ConversationFlow({ user }: { user: User }) {
  const conversation = useConversation(user)
  const { screen, state } = conversation
  // Loads the streak shown before the conversation ("6 -> 7 days" at the end)
  useQuery({ queryKey: queryKeys.dashboardSummary, queryFn: ({ signal }) => dashboardApi.summary(signal) })

  // Leaving mid-conversation asks first (logout and session expiry pass through)
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (screen.kind === 'active' || screen.kind === 'scoring') &&
      currentLocation.pathname !== nextLocation.pathname &&
      nextLocation.pathname !== '/login',
  )

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [screen.kind])

  return (
    <>
      {screen.kind === 'start' && (
        <div className="flex flex-col gap-10">
          <ConversationStart
            level={user.currentLevel}
            starting={conversation.starting}
            error={conversation.startError}
            onStart={(topic) => void conversation.start(topic)}
          />
          <ConversationHistory />
        </div>
      )}

      {screen.kind === 'restoring' && <CenteredOrb title="Picking up where you left off…" />}

      {screen.kind === 'active' && (
        <ConversationView
          state={state}
          dispatch={conversation.dispatch}
          startedAt={conversation.startedAt}
          coachSpeaking={conversation.coachSpeaking}
          voiceSupported={conversation.voiceSupported}
          onSend={(text, seconds) => void conversation.send(text, seconds)}
          onRecordStart={conversation.recordStarted}
          onSkip={conversation.skipSpeech}
          onEnd={() => void conversation.end()}
        />
      )}

      {screen.kind === 'scoring' && (
        <CenteredOrb
          title="Scoring your conversation…"
          text="Fluency, grammar and vocabulary, plus a few tips. This takes a few seconds."
        />
      )}

      {screen.kind === 'summary' && (
        <ConversationSummaryView data={screen.data} onPractiseAgain={conversation.backToStart} />
      )}

      <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave this conversation?</DialogTitle>
            <DialogDescription>
              It stays open for 30 minutes, so you can come back and carry on. After that it’s scored with
              what you’ve said so far.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => blocker.reset?.()}>
              Keep talking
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
