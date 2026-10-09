import { motion } from 'framer-motion'
import { CheckCircle2, Mic, Volume2, VolumeX } from 'lucide-react'
import type { DailyWord } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LevelBadge } from '@/components/shared/level-badge'
import { cn } from '@/lib/utils'
import { CATEGORY_LABELS } from '@/lib/words'

export interface WordSpeech {
  /** Key of what is being read aloud right now ("12-word", "12-example"), or null. */
  playing: string | null
  supported: boolean
  /** Reads `text` aloud, or stops if `key` is already playing. */
  toggle: (key: string, text: string) => void
}

interface WordCardProps {
  word: DailyWord
  speech: WordSpeech
  /** True right after the user learned it in this session: the card flips over. */
  justLearned?: boolean
  onPractise: (word: DailyWord) => void
}

export function WordCard({ word, speech, justLearned = false, onPractise }: WordCardProps) {
  const learned = word.status === 'LEARNED'
  const titleId = `word-${word.id}`

  return (
    <motion.article
      aria-labelledby={titleId}
      className={cn(
        'flex flex-col gap-4 rounded-2xl border bg-surface p-5 shadow-sm sm:p-6',
        learned ? 'border-teal/45' : 'border-border',
      )}
      style={{ transformPerspective: 900 }}
      animate={justLearned ? { rotateY: [0, -90, 0], scale: [1, 1.02, 1] } : undefined}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex flex-wrap items-center gap-2">
        {word.level && <LevelBadge level={word.level} size="sm" />}
        {word.category && <Badge variant="outline">{CATEGORY_LABELS[word.category]}</Badge>}
        <span className="ml-auto">
          {learned ? (
            <Badge variant="success">
              <CheckCircle2 aria-hidden="true" /> Learned
            </Badge>
          ) : (
            <Badge>To practise</Badge>
          )}
        </span>
      </div>

      <div className="flex items-start justify-between gap-3">
        <h3 id={titleId} className="text-2xl leading-tight font-semibold sm:text-3xl">
          {word.word}
        </h3>
        <SpeakButton
          speech={speech}
          speechKey={`${word.id}-word`}
          text={word.word}
          label={`Hear “${word.word}”`}
        />
      </div>

      {word.meaning && <p className="text-muted-foreground">{word.meaning}</p>}

      {word.exampleSentence && (
        <div className="flex items-start gap-2 rounded-xl bg-surface-muted px-4 py-3">
          <p className="flex-1 text-sm leading-relaxed">
            <span className="sr-only">Example: </span>“{word.exampleSentence}”
          </p>
          <SpeakButton
            speech={speech}
            speechKey={`${word.id}-example`}
            text={word.exampleSentence}
            label="Hear the example"
            className="-my-1 -mr-2"
          />
        </div>
      )}

      <div className="mt-auto pt-1">
        {learned ? (
          <div className="flex flex-col gap-1 rounded-xl bg-teal-soft px-4 py-3">
            <span className="text-xs font-medium text-teal-strong">Your sentence</span>
            <p className="text-sm">{word.userSentence ?? 'Learned today.'}</p>
          </div>
        ) : (
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => onPractise(word)}>
            <Mic aria-hidden="true" /> Practise
          </Button>
        )}
      </div>
    </motion.article>
  )
}

export function SpeakButton({
  speech,
  speechKey,
  text,
  label,
  className,
}: {
  speech: WordSpeech
  speechKey: string
  text: string
  label: string
  className?: string
}) {
  if (!speech.supported) return null
  const playing = speech.playing === speechKey
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      className={cn('shrink-0 text-muted-foreground', playing && 'text-teal-strong', className)}
      aria-label={playing ? 'Stop' : label}
      aria-pressed={playing}
      onClick={() => speech.toggle(speechKey, text)}
    >
      {playing ? <VolumeX /> : <Volume2 />}
    </Button>
  )
}
