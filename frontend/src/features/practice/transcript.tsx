import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { markCorrections, type ChatMessage, type TurnNotesBase } from './turn-core'

interface TranscriptProps {
  messages: ChatMessage[]
  turns: TurnNotesBase[]
  highlighted: string | null
  onSelectCorrection?: (key: string) => void
  /** Shows the coach's "thinking" bubble at the end. */
  thinking?: boolean
  /** Who the AI is: "Coach" in a conversation, "Interviewer" in an interview. */
  aiLabel?: string
  className?: string
}

/** The session so far. Corrected phrases in the user's messages are underlined and open their correction. */
export function Transcript({
  messages,
  turns,
  highlighted,
  onSelectCorrection,
  thinking = false,
  aiLabel = 'Coach',
  className,
}: TranscriptProps) {
  const end = useRef<HTMLDivElement>(null)

  // Keep the newest message in view
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages.length, thinking])

  return (
    <div
      className={cn('flex flex-col gap-3', className)}
      aria-label="Conversation"
      role="log"
      aria-live="polite"
    >
      {messages.map((message) => {
        const notes = message.turn !== undefined ? turns.find((t) => t.turn === message.turn) : undefined
        return message.sender === 'AI' ? (
          <div key={message.id} className="max-w-[88%] rounded-2xl rounded-tl-md bg-surface-muted px-4 py-3">
            <span className="mb-1 flex items-center gap-2 text-xs font-medium text-teal-strong">
              {aiLabel}
              {message.badge && (
                <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-muted-foreground">
                  {message.badge}
                </span>
              )}
            </span>
            <p className="leading-relaxed">{message.text}</p>
          </div>
        ) : (
          <div
            key={message.id}
            className={cn(
              'ml-auto max-w-[88%] rounded-2xl rounded-tr-md bg-coral-soft px-4 py-3',
              message.pending && 'opacity-70',
            )}
          >
            <span className="mb-1 flex items-center justify-between gap-3 text-xs font-medium text-coral-strong">
              You
              {message.pending && <span className="font-normal text-muted-foreground">Sending…</span>}
            </span>
            <p className="leading-relaxed">
              {notes && notes.corrections.length > 0
                ? markCorrections(message.text, notes.turn, notes.corrections).map((segment, i) =>
                    segment.key ? (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onSelectCorrection?.(segment.key!)}
                        aria-label={`“${segment.text}”: see the correction`}
                        className={cn(
                          'rounded-sm underline decoration-coral-strong decoration-2 underline-offset-4 transition-colors hover:bg-coral/15',
                          highlighted === segment.key && 'bg-coral/20',
                        )}
                      >
                        {segment.text}
                      </button>
                    ) : (
                      <span key={i}>{segment.text}</span>
                    ),
                  )
                : message.text}
            </p>
          </div>
        )
      })}
      {thinking && (
        <div
          className="flex w-fit items-center gap-2 rounded-2xl rounded-tl-md bg-surface-muted px-4 py-3"
          role="status"
        >
          <span className="text-xs font-medium text-teal-strong">{aiLabel}</span>
          <span className="flex gap-1" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1.5 animate-pulse rounded-full bg-muted-foreground"
                style={{ animationDelay: `${i * 160}ms` }}
              />
            ))}
          </span>
          <span className="sr-only">is thinking</span>
        </div>
      )}
      <div ref={end} />
    </div>
  )
}
