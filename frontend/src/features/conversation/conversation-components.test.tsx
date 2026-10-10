import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Composer } from '@/features/practice/composer'
import type { ChatMessage, TurnNotes } from './conversation-machine'
import { CorrectionsPanel } from './corrections-panel'
import { Transcript } from '@/features/practice/transcript'

// jsdom has no scrollIntoView
Element.prototype.scrollIntoView = vi.fn()

const messages: ChatMessage[] = [
  { id: 'ai-0', sender: 'AI', text: 'How do code reviews work in your team?' },
  { id: 'u1', sender: 'USER', text: 'We does code reviews daily.', turn: 1 },
  { id: 'ai-1', sender: 'AI', text: 'Nice! What do you look for?' },
  { id: 'u2', sender: 'USER', text: 'Mostly tests.', turn: 2 },
]

const turns: TurnNotes[] = [
  {
    turn: 1,
    messageId: 'u1',
    corrections: [
      {
        type: 'GRAMMAR',
        originalText: 'we does',
        correctedText: 'we do',
        explanation: 'Use “do” with “we”.',
      },
    ],
    fillerWords: [],
    dailyWordsUsed: ['catch up'],
  },
  { turn: 2, messageId: 'u2', corrections: [], fillerWords: ['um', 'basically'], dailyWordsUsed: [] },
]

describe('Transcript', () => {
  it('labels coach and user messages and underlines corrected phrases', () => {
    const onSelect = vi.fn()
    render(<Transcript messages={messages} turns={turns} highlighted={null} onSelectCorrection={onSelect} />)
    expect(screen.getAllByText('Coach')).toHaveLength(2)
    expect(screen.getAllByText('You')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: '“We does”: see the correction' }))
    expect(onSelect).toHaveBeenCalledWith('1-0')
  })

  it('shows a pending message and the thinking bubble', () => {
    render(
      <Transcript
        messages={[...messages, { id: 'u3', sender: 'USER', text: 'Sending this', pending: true }]}
        turns={turns}
        highlighted={null}
        thinking
      />,
    )
    expect(screen.getByText('Sending…')).toBeTruthy()
    expect(screen.getByText('is thinking')).toBeTruthy()
  })
})

describe('CorrectionsPanel', () => {
  it('lists turns newest first with corrections, filler words and daily words', () => {
    render(<CorrectionsPanel turns={turns} highlighted="1-0" />)
    const headings = screen.getAllByRole('heading').map((h) => h.textContent)
    expect(headings).toEqual(['Turn 2', 'Turn 1'])
    expect(screen.getByText(/Filler words: “um”, “basically”/)).toBeTruthy()
    expect(screen.getByText('Used today’s word: catch up')).toBeTruthy()
    const highlighted = screen.getByText('we does').closest('li')!
    expect(highlighted.className).toContain('ring-3')
    expect(within(highlighted).getByText('Grammar')).toBeTruthy()
  })

  it('has an encouraging empty state', () => {
    render(<CorrectionsPanel turns={[]} highlighted={null} />)
    expect(screen.getByText('Corrections appear here')).toBeTruthy()
  })
})

describe('Composer (typing)', () => {
  // jsdom has no speech recognition, so the composer falls back to typing
  const props = () => ({
    phase: 'idle' as const,
    draft: '',
    onDraftChange: vi.fn(),
    onRecordStart: vi.fn(),
    onRecordStop: vi.fn(),
    onSend: vi.fn(),
  })

  it('explains the fallback and sends with Enter (Shift+Enter is a new line)', () => {
    const p = { ...props(), draft: 'We review every pull request.' }
    render(<Composer {...p} maxLength={1000} />)
    expect(screen.getByText(/Voice input isn’t available in this browser/)).toBeTruthy()
    const box = screen.getByRole('textbox', { name: 'Your message' })
    fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
    expect(p.onSend).not.toHaveBeenCalled()
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(p.onSend).toHaveBeenCalledWith('We review every pull request.', undefined)
  })

  it('does not send while a reply is on its way, or when the conversation is full', () => {
    const sending = { ...props(), phase: 'sending' as const, draft: 'Hello there' }
    const { unmount } = render(<Composer {...sending} maxLength={1000} />)
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true)
    unmount()
    render(<Composer {...props()} draft="More" disabled maxLength={1000} />)
    expect(screen.getByPlaceholderText(/This conversation is full/)).toBeTruthy()
  })
})
