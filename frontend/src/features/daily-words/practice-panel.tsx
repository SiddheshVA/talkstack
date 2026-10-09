import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Check, CheckCircle2, Lightbulb, RotateCcw } from 'lucide-react'
import { ApiError } from '@/api/client'
import { dailyWordsApi } from '@/api/endpoints'
import type { DailyWord, WordPracticeResult } from '@/api/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { AnswerInput } from '@/components/shared/answer-input'
import { VoiceOrb } from '@/components/shared/voice-orb'
import { countWords, MAX_SENTENCE_CHARS, MIN_SENTENCE_WORDS } from '@/lib/words'
import { SpeakButton, type WordSpeech } from './word-card'

interface PracticePanelProps {
  /** The word being practised; null closes the panel. */
  word: DailyWord | null
  speech: WordSpeech
  /** The next word still to practise after this one (offered after a correct answer). */
  nextWord: DailyWord | null
  onClose: () => void
  onNext: (word: DailyWord) => void
  /** Called after a correct sentence (or a word that was already learned). */
  onLearned: (word: DailyWord, sentence: string) => void
  /** Called after a sentence that was not correct yet (its mistakes were saved). */
  onNotYet: () => void
  /** The word is not today's any more (the day changed): refresh the list. */
  onStale: () => void
}

/** Focused practice: a dialog on larger screens, a full-screen sheet on phones. */
export function PracticePanel(props: PracticePanelProps) {
  const { word, onClose } = props
  return (
    <Dialog open={word !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="max-h-dvh overflow-y-auto max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 max-sm:p-5 max-sm:pt-6 sm:max-w-lg"
        aria-describedby={undefined}
      >
        {/* Keyed by word: every word starts with an empty sentence and a fresh state */}
        {word && <PracticeBody key={word.id} {...props} word={word} />}
      </DialogContent>
    </Dialog>
  )
}

type Phase = 'compose' | 'checking' | 'result'

function PracticeBody({
  word,
  speech,
  nextWord,
  onClose,
  onNext,
  onLearned,
  onNotYet,
  onStale,
}: PracticePanelProps & { word: DailyWord }) {
  const [sentence, setSentence] = useState('')
  const [phase, setPhase] = useState<Phase>('compose')
  const [result, setResult] = useState<WordPracticeResult | null>(null)
  const [submitted, setSubmitted] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)

  const ready = countWords(sentence) >= MIN_SENTENCE_WORDS && sentence.trim().length <= MAX_SENTENCE_CHARS

  const check = async () => {
    const text = sentence.trim()
    setPhase('checking')
    setError(null)
    setFieldError(null)
    setSubmitted(text)
    try {
      const response = await dailyWordsApi.practice(word.id, text)
      setResult(response)
      setPhase('result')
      if (response.correct) onLearned(word, text)
      else onNotYet()
    } catch (caught) {
      setPhase('compose')
      if (!(caught instanceof ApiError)) {
        setError('Something went wrong. Please try again.')
      } else if (caught.status === 400) {
        setFieldError(caught.fieldErrors.sentence ?? caught.message)
      } else if (caught.status === 409 && /already learned/i.test(caught.message)) {
        setResult({
          correct: true,
          feedback: 'You’ve already learned this word.',
          correctedSentence: null,
          status: 'LEARNED',
        })
        setPhase('result')
        onLearned(word, word.userSentence ?? text)
      } else if (caught.status === 409) {
        setError('This word is from an earlier day. We’ve refreshed today’s words for you.')
        onStale()
      } else {
        // 502/503/network: the sentence stays, so the user can just try again
        setError(`${caught.message} Your sentence is still here.`)
      }
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2 pr-8">
        <p className="text-sm font-medium text-muted-foreground">Practise a word</p>
        <div className="flex items-center gap-2">
          <DialogTitle className="text-3xl leading-tight sm:text-4xl">{word.word}</DialogTitle>
          <SpeakButton
            speech={speech}
            speechKey={`${word.id}-word`}
            text={word.word}
            label={`Hear “${word.word}”`}
          />
        </div>
        {word.meaning && <DialogDescription className="text-base">{word.meaning}</DialogDescription>}
      </div>

      {phase === 'compose' && (
        <>
          <p className="font-heading text-lg font-semibold">Say a sentence using “{word.word}”</p>
          <AnswerInput
            value={sentence}
            onChange={setSentence}
            label={`Your sentence with ${word.word}`}
            minWords={MIN_SENTENCE_WORDS}
            maxLength={MAX_SENTENCE_CHARS}
            placeholder={`Write one sentence that uses “${word.word}”…`}
            error={fieldError ?? error}
          />
          <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => void check()} disabled={!ready}>
              <Check aria-hidden="true" /> Check my sentence
            </Button>
          </div>
        </>
      )}

      {phase === 'checking' && (
        <div className="flex flex-col items-center gap-4 py-8 text-center" role="status">
          <VoiceOrb state="thinking" size={120} label="Checking your sentence" />
          <p className="font-heading text-xl font-semibold">Checking your sentence…</p>
          <p className="max-w-xs text-sm text-muted-foreground">“{submitted}”</p>
        </div>
      )}

      {phase === 'result' && result && (
        <ResultView
          word={word}
          result={result}
          sentence={submitted}
          nextWord={nextWord}
          onTryAgain={() => {
            setResult(null)
            setPhase('compose')
          }}
          onNext={onNext}
          onClose={onClose}
        />
      )}
    </div>
  )
}

function ResultView({
  word,
  result,
  sentence,
  nextWord,
  onTryAgain,
  onNext,
  onClose,
}: {
  word: DailyWord
  result: WordPracticeResult
  sentence: string
  nextWord: DailyWord | null
  onTryAgain: () => void
  onNext: (word: DailyWord) => void
  onClose: () => void
}) {
  if (result.correct) {
    return (
      <div className="flex flex-col gap-5" role="status">
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-teal-soft px-5 py-6 text-center">
          <motion.span
            className="grid size-14 place-items-center rounded-full bg-surface text-teal-strong shadow-sm"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 16 }}
          >
            <CheckCircle2 className="size-8" aria-hidden="true" />
          </motion.span>
          <p className="font-heading text-2xl font-semibold">Nicely done!</p>
          <p className="text-sm">“{word.word}” is now in your learned words.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-medium text-muted-foreground">Your sentence</p>
          <p className="rounded-xl border border-border px-4 py-3">{sentence}</p>
        </div>
        <p className="text-muted-foreground">{result.feedback}</p>
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          {nextWord ? (
            <>
              <Button variant="ghost" onClick={onClose}>
                Done
              </Button>
              <Button onClick={() => onNext(nextWord)}>
                Next word: {nextWord.word} <ArrowRight aria-hidden="true" />
              </Button>
            </>
          ) : (
            <Button onClick={onClose}>Done</Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5" role="status">
      <div className="flex items-start gap-3 rounded-2xl border-l-4 border-coral/70 bg-surface-muted px-5 py-4">
        <Lightbulb className="mt-0.5 size-5 shrink-0 text-coral-strong" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="font-heading text-lg font-semibold">Almost there</p>
          <p className="text-sm">{result.feedback}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2 rounded-xl border border-border p-4 text-sm">
        <p>
          <span className="sr-only">You said: </span>
          <span className="text-before">{sentence}</span>
        </p>
        {result.correctedSentence && (
          <p className="flex items-start gap-2 font-medium">
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
            <span>
              <span className="sr-only">Better: </span>
              {result.correctedSentence}
            </span>
          </p>
        )}
      </div>
      <p className="text-sm text-muted-foreground">
        Try your own sentence again. The words are yours, so it sticks better.
      </p>
      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
        <Button onClick={onTryAgain}>
          <RotateCcw aria-hidden="true" /> Try again
        </Button>
      </div>
    </div>
  )
}
