import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FeedbackCard } from './feedback'
import { QuestionReview } from './interview-results'
import { InterviewSetupForm } from './interview-setup'

const evaluation = {
  contentScore: 6,
  contentFeedback: 'Mostly right; mention thread safety.',
  communicationFeedback: 'Clear and calm.',
  improvedAnswer: 'A HashMap stores key-value pairs and is not thread-safe.',
}

describe('FeedbackCard', () => {
  it('shows the score, both kinds of feedback, corrections and filler words', () => {
    render(
      <FeedbackCard
        evaluation={evaluation}
        corrections={[
          { type: 'GRAMMAR', originalText: 'HashMap are', correctedText: 'HashMap is', explanation: null },
        ]}
        fillerWords={['um']}
        speaking={false}
        onSpeak={vi.fn()}
        onStop={vi.fn()}
        onNext={vi.fn()}
        nextLabel="Next question"
      />,
    )
    expect(screen.getByText('content score', { exact: false }).parentElement?.textContent).toContain('6/10')
    expect(screen.getByText('Mostly right; mention thread safety.')).toBeTruthy()
    expect(screen.getByText('Clear and calm.')).toBeTruthy()
    expect(screen.getByText('HashMap are')).toBeTruthy()
    expect(screen.getByText(/Filler words: “um”/)).toBeTruthy()
  })

  it('folds the stronger answer away until asked, and can read it aloud', () => {
    const onSpeak = vi.fn()
    const onNext = vi.fn()
    render(
      <FeedbackCard
        evaluation={evaluation}
        corrections={[]}
        fillerWords={[]}
        speaking={false}
        onSpeak={onSpeak}
        onStop={vi.fn()}
        onNext={onNext}
        nextLabel="Answer the follow-up"
      />,
    )
    expect(screen.queryByText(evaluation.improvedAnswer)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Stronger answer' }))
    expect(screen.getByText(evaluation.improvedAnswer)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Hear it' }))
    expect(onSpeak).toHaveBeenCalledWith(evaluation.improvedAnswer)
    fireEvent.click(screen.getByRole('button', { name: /Answer the follow-up/ }))
    expect(onNext).toHaveBeenCalled()
  })
})

describe('QuestionReview', () => {
  it('numbers main questions, marks follow-ups and attaches each answer’s corrections', () => {
    render(
      <QuestionReview
        answers={[
          { question: 'What is a HashMap?', isFollowUp: false, answer: 'HashMap are fast.', evaluation },
          { question: 'And with two threads?', isFollowUp: true, answer: 'It breaks.', evaluation },
          { question: 'What is an index?', isFollowUp: false, answer: 'It makes reads faster.', evaluation },
        ]}
        corrections={[
          { type: 'GRAMMAR', originalText: 'HashMap are', correctedText: 'HashMap is', explanation: null },
        ]}
      />,
    )
    const items = screen.getAllByRole('listitem').filter((li) => li.querySelector('blockquote'))
    expect(items.map((li) => within(li).getByText(/^Question \d$/).textContent)).toEqual([
      'Question 1',
      'Question 1',
      'Question 2',
    ])
    expect(within(items[1]!).getByText('Follow-up')).toBeTruthy()
    expect(within(items[0]!).getByText('HashMap are', { selector: '.text-before' })).toBeTruthy()
    expect(within(items[2]!).queryByText('HashMap are', { selector: '.text-before' })).toBeNull()
  })
})

describe('InterviewSetupForm', () => {
  beforeEach(() => {
    localStorage.clear()
  })
  afterEach(() => {
    localStorage.clear()
  })

  it('starts with the defaults and remembers the chosen setup', () => {
    const onStart = vi.fn()
    const { unmount } = render(<InterviewSetupForm starting={false} error={null} onStart={onStart} />)
    fireEvent.click(screen.getByRole('radio', { name: /Data Engineer/ }))
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Mode' })).getByRole('radio', { name: /^Mock/ }),
    )
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Number of questions' })).getByRole('radio', {
        name: '7',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: /Start interview/ }))
    expect(onStart).toHaveBeenCalledWith({
      role: 'Data Engineer',
      roundType: 'TECHNICAL',
      difficulty: 'JUNIOR',
      mode: 'MOCK',
      questionCount: 7,
    })
    unmount()
    render(<InterviewSetupForm starting={false} error={null} onStart={vi.fn()} />)
    expect(screen.getByRole('radio', { name: /Data Engineer/ }).getAttribute('aria-checked')).toBe('true')
  })

  it('asks for the project only in a project round, and sends it trimmed', () => {
    const onStart = vi.fn()
    render(<InterviewSetupForm starting={false} error={null} onStart={onStart} />)
    expect(screen.queryByLabelText(/Your project/)).toBeNull()
    fireEvent.click(
      within(screen.getByRole('radiogroup', { name: 'Round' })).getByRole('radio', { name: /^Project/ }),
    )
    fireEvent.change(screen.getByLabelText(/Your project/), { target: { value: '  A canteen app.  ' } })
    fireEvent.click(screen.getByRole('button', { name: /Start interview/ }))
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ roundType: 'PROJECT', projectContext: 'A canteen app.' }),
    )
  })
})

describe('answer timer', () => {
  it('counts down two minutes, then nudges without cutting the answer off', async () => {
    vi.useFakeTimers()
    const { InterviewView } = await import('./interview-view')
    const { initialInterview } = await import('./interview-machine')
    localStorage.setItem('talkstack.answerTimer', '1')
    render(
      <InterviewView
        state={{
          ...initialInterview(),
          questionCount: 3,
          currentQuestion: 'What is a HashMap?',
          role: 'SDE-1',
        }}
        dispatch={vi.fn()}
        startedAt={null}
        coachSpeaking={false}
        voiceSupported={false}
        onSend={vi.fn()}
        onNext={vi.fn()}
        onReplay={vi.fn()}
        onStopSpeaking={vi.fn()}
        onSpeakText={vi.fn()}
        onEnd={vi.fn()}
      />,
    )
    expect(screen.getByRole('timer').textContent).toContain('2:00')
    act(() => vi.advanceTimersByTime(30_000))
    expect(screen.getByRole('timer').textContent).toContain('1:30')
    act(() => vi.advanceTimersByTime(90_000))
    expect(screen.getByRole('timer').textContent).toContain('Time’s up')
    vi.useRealTimers()
    localStorage.clear()
  })
})
