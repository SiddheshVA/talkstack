import { useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpenText, History, RotateCw } from 'lucide-react'
import { toast } from 'sonner'
import { ApiError } from '@/api/client'
import { dailyWordsApi } from '@/api/endpoints'
import { queryKeys } from '@/api/query-client'
import type { DailyWord, DailyWordsToday } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EmptyState } from '@/components/shared/empty-state'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { useAuth } from '@/features/auth/auth-provider'
import { PracticePanel } from '@/features/daily-words/practice-panel'
import { TodayHeader } from '@/features/daily-words/today-header'
import { WordCard, type WordSpeech } from '@/features/daily-words/word-card'
import { WordHistory } from '@/features/daily-words/word-history'
import { useSpeechSynthesis } from '@/hooks/use-speech-synthesis'
import { useSpeechLang } from '@/lib/voice-settings'

export function DailyWordsPage() {
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'all' ? 'all' : 'today'
  const setView = (next: string) => setParams(next === 'all' ? { view: 'all' } : {}, { replace: true })

  return (
    <Tabs value={view} onValueChange={setView}>
      <TabsList aria-label="Daily words">
        <TabsTrigger value="today">
          <BookOpenText aria-hidden="true" /> Today
        </TabsTrigger>
        <TabsTrigger value="all">
          <History aria-hidden="true" /> All words
        </TabsTrigger>
      </TabsList>
      <TabsContent value="today">
        <TodayWords />
      </TabsContent>
      <TabsContent value="all">
        <h1 className="sr-only">All your words</h1>
        <WordHistory onShowToday={() => setView('today')} />
      </TabsContent>
    </Tabs>
  )
}

function TodayWords() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const lang = useSpeechLang()
  const tts = useSpeechSynthesis({ level: user?.currentLevel ?? 'B1', lang })
  const [playing, setPlaying] = useState<string | null>(null)
  const [practising, setPractising] = useState<DailyWord | null>(null)
  const [justLearned, setJustLearned] = useState<number | null>(null)
  const [celebrate, setCelebrate] = useState(false)

  const today = useQuery({
    queryKey: queryKeys.dailyWordsToday,
    queryFn: ({ signal }) => dailyWordsApi.today(signal),
    staleTime: 5 * 60_000,
    // 409 (no level) is final; generation errors (502/503) are worth one more try
    retry: (count, error) => !(error instanceof ApiError && error.status === 409) && count < 1,
  })

  const speech: WordSpeech = {
    playing: tts.speaking ? playing : null,
    supported: tts.supported,
    toggle: (key, text) => {
      if (tts.speaking && playing === key) {
        tts.stop()
        setPlaying(null)
        return
      }
      setPlaying(key)
      tts.speak(text, () => setPlaying(null))
    },
  }

  const words = today.data?.words ?? []
  const nextWord = (after: DailyWord | null) =>
    words.find((w) => w.status === 'PENDING' && w.id !== after?.id) ?? null

  const markLearned = (word: DailyWord, sentence: string) => {
    const before = queryClient.getQueryData<DailyWordsToday>(queryKeys.dailyWordsToday)
    const updated = before && {
      ...before,
      words: before.words.map((w) =>
        w.id === word.id
          ? { ...w, status: 'LEARNED' as const, userSentence: sentence, learnedAt: new Date().toISOString() }
          : w,
      ),
    }
    if (updated) queryClient.setQueryData(queryKeys.dailyWordsToday, updated)
    setJustLearned(word.id)
    const allLearned = updated?.words.every((w) => w.status === 'LEARNED') ?? false
    const wasAllLearned = before?.words.every((w) => w.status === 'LEARNED') ?? false
    if (allLearned && !wasAllLearned) {
      setCelebrate(true)
      toast.success('All five words learned!', { description: 'Your streak is safe for today.' })
    }
    // Streak, today's counts, history and the sidebar all change with a learned word
    void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    void queryClient.invalidateQueries({ queryKey: ['daily-words', 'history'] })
    void queryClient.invalidateQueries({ queryKey: queryKeys.me })
  }

  if (today.isError && today.error instanceof ApiError && today.error.status === 409) {
    return <Navigate to="/app/level-test" replace state={{ notice: 'daily-words' }} />
  }

  if (today.isPending) return <PickingWords />

  if (today.isError) {
    return (
      <EmptyState
        icon={RotateCw}
        title="Today’s words didn’t arrive"
        description={`${today.error.message} Nothing is lost: we’ll pick them as soon as the coach is free.`}
        action={<Button onClick={() => void today.refetch()}>Try again</Button>}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <TodayHeader
        date={today.data.date}
        words={words}
        celebrate={celebrate}
        onPractiseNext={setPractising}
      />
      <div className="grid gap-4 md:grid-cols-2">
        {words.map((word) => (
          <WordCard
            key={word.id}
            word={word}
            speech={speech}
            justLearned={justLearned === word.id}
            onPractise={setPractising}
          />
        ))}
      </div>
      <PracticePanel
        word={practising}
        speech={speech}
        nextWord={nextWord(practising)}
        onClose={() => setPractising(null)}
        onNext={setPractising}
        onLearned={markLearned}
        onNotYet={() => void queryClient.invalidateQueries({ queryKey: ['dashboard'] })}
        onStale={() => void queryClient.invalidateQueries({ queryKey: queryKeys.dailyWordsToday })}
      />
    </div>
  )
}

/** The first visit of the day generates the words with the AI: a few seconds, so show what is happening. */
function PickingWords() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-surface px-6 py-10 text-center shadow-sm">
        <VoiceOrb state="thinking" size={110} label="Picking today’s words" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold sm:text-3xl">Picking today’s words for you…</h1>
          <p className="text-muted-foreground" role="status">
            Five words for your level, from everyday, tech and interview English.
          </p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}
