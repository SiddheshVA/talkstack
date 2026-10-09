import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Check, Volume2, VolumeX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AnswerInput } from '@/components/shared/answer-input'
import { cn } from '@/lib/utils'
import { setReadAloud } from '@/lib/voice-settings'
import type { LevelTestProgress } from './progress-store'
import { isAnswerLongEnough, MAX_ANSWER, MIN_ANSWER } from './use-level-test'

interface LevelTestQuestionProps {
  progress: LevelTestProgress
  readAloud: boolean
  ttsSupported: boolean
  coachSpeaking: boolean
  onReplay: () => void
  onStopSpeaking: () => void
  onAnswer: (text: string) => void
  onBack: () => void
  onNext: () => void
}

export function LevelTestQuestion({
  progress,
  readAloud,
  ttsSupported,
  coachSpeaking,
  onReplay,
  onStopSpeaking,
  onAnswer,
  onBack,
  onNext,
}: LevelTestQuestionProps) {
  const { index, questions, answers } = progress
  const question = questions[index]
  const answer = answers[index] ?? ''
  const isLast = index === questions.length - 1
  const ready = isAnswerLongEnough(answer)
  const heading = useRef<HTMLHeadingElement>(null)

  // Move focus to the new question so screen readers announce it
  useEffect(() => {
    heading.current?.focus()
  }, [index])

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-1 flex-col gap-2">
          <p className="text-data text-sm text-muted-foreground">
            Question {index + 1} of {questions.length}
          </p>
          <div
            role="progressbar"
            aria-label="Level test progress"
            aria-valuemin={0}
            aria-valuemax={questions.length}
            aria-valuenow={index + 1}
            className="flex gap-1.5"
          >
            {questions.map((q, i) => (
              <span
                key={q.questionIndex}
                className={cn(
                  'h-1.5 flex-1 rounded-full transition-colors duration-300',
                  i < index ? 'bg-teal' : i === index ? 'bg-foreground' : 'bg-surface-sunken',
                )}
              />
            ))}
          </div>
        </div>
        {ttsSupported && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-pressed={readAloud}
            aria-label={readAloud ? 'Stop reading questions aloud' : 'Read questions aloud'}
            title={readAloud ? 'Reading questions aloud' : 'Questions are not read aloud'}
            onClick={() => {
              if (readAloud) onStopSpeaking()
              setReadAloud(!readAloud)
            }}
          >
            {readAloud ? <Volume2 /> : <VolumeX />}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl leading-snug font-semibold outline-none sm:text-3xl"
        >
          {question?.text}
        </h1>
        {ttsSupported && (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3 w-fit text-muted-foreground"
            onClick={coachSpeaking ? onStopSpeaking : onReplay}
          >
            {coachSpeaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
            {coachSpeaking ? 'Stop reading' : 'Hear the question again'}
          </Button>
        )}
      </div>

      <AnswerInput
        key={index}
        value={answer}
        onChange={onAnswer}
        label={`Your answer to: ${question?.text ?? ''}`}
        minLength={MIN_ANSWER}
        maxLength={MAX_ANSWER}
        coachSpeaking={coachSpeaking}
        onRecordingStart={onStopSpeaking}
      />

      <div className="flex items-center justify-between gap-3 border-t border-border pt-5">
        <Button variant="ghost" onClick={onBack} disabled={index === 0}>
          <ArrowLeft aria-hidden="true" /> Back
        </Button>
        <Button onClick={onNext} disabled={!ready} size="lg">
          {isLast ? (
            <>
              <Check aria-hidden="true" /> Finish the test
            </>
          ) : (
            <>
              Next question <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
