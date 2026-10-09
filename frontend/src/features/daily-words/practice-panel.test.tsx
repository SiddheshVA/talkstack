import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import type { DailyWord } from '@/api/types'
import { PracticePanel } from './practice-panel'

const practice = vi.fn()
vi.mock('@/api/endpoints', () => ({ dailyWordsApi: { practice: (...args: unknown[]) => practice(...args) } }))

const word = (id: number, text: string, status: DailyWord['status'] = 'PENDING'): DailyWord => ({
  id,
  word: text,
  meaning: 'a balance between two things you cannot have at the same time',
  exampleSentence: 'Caching is a trade-off between speed and fresh data.',
  level: 'B1',
  category: 'TECH',
  assignedDate: '2026-10-09',
  status,
  userSentence: null,
  learnedAt: null,
})

const SENTENCE = 'Every design choice is a trade-off for our team.'

function setup(overrides: Partial<React.ComponentProps<typeof PracticePanel>> = {}) {
  const props = {
    word: word(2, 'trade-off'),
    speech: { playing: null, supported: false, toggle: vi.fn() },
    nextWord: word(3, 'bottleneck'),
    onClose: vi.fn(),
    onNext: vi.fn(),
    onLearned: vi.fn(),
    onNotYet: vi.fn(),
    onStale: vi.fn(),
    ...overrides,
  }
  render(<PracticePanel {...props} />)
  return props
}

const field = () => screen.getByRole('textbox', { name: /Your sentence with trade-off/ })
const checkButton = () => screen.getByRole('button', { name: /Check my sentence/ })

describe('PracticePanel', () => {
  // A block body: a function returned from beforeEach would run as teardown
  beforeEach(() => {
    practice.mockReset()
  })

  it('asks for a sentence and needs at least 5 words', () => {
    setup()
    expect(screen.getByText('Say a sentence using “trade-off”')).toBeTruthy()
    fireEvent.change(field(), { target: { value: 'It is a trade-off' } })
    expect((checkButton() as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/at least 5 words \(4 so far\)/)).toBeTruthy()
    fireEvent.change(field(), { target: { value: SENTENCE } })
    expect((checkButton() as HTMLButtonElement).disabled).toBe(false)
  })

  it('a correct sentence shows success and reports the word as learned', async () => {
    practice.mockResolvedValue({
      correct: true,
      feedback: 'Natural and correct.',
      correctedSentence: null,
      status: 'LEARNED',
    })
    const props = setup()
    fireEvent.change(field(), { target: { value: SENTENCE } })
    fireEvent.click(checkButton())
    expect(await screen.findByText('Nicely done!')).toBeTruthy()
    expect(practice).toHaveBeenCalledWith(2, SENTENCE)
    expect(props.onLearned).toHaveBeenCalledWith(props.word, SENTENCE)
    expect(screen.getByText('Natural and correct.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Next word: bottleneck/ }))
    expect(props.onNext).toHaveBeenCalledWith(props.nextWord)
  })

  it('a sentence that is not right yet shows before -> after and Try again keeps it', async () => {
    practice.mockResolvedValue({
      correct: false,
      feedback: '“Trade-off” is a noun.',
      correctedSentence: 'There is a trade-off between speed and safety.',
      status: 'PENDING',
    })
    const props = setup()
    fireEvent.change(field(), { target: { value: 'We trade-off speed and safety always.' } })
    fireEvent.click(checkButton())
    expect(await screen.findByText('Almost there')).toBeTruthy()
    expect(screen.getByText('There is a trade-off between speed and safety.')).toBeTruthy()
    expect(props.onNotYet).toHaveBeenCalled()
    expect(props.onLearned).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }))
    expect((field() as HTMLTextAreaElement).value).toBe('We trade-off speed and safety always.')
  })

  it('keeps the sentence when the AI is busy (503) so it can be retried', async () => {
    practice.mockRejectedValueOnce(
      new ApiError(503, 'The coach is busy right now. Please try again in a moment.'),
    )
    setup()
    fireEvent.change(field(), { target: { value: SENTENCE } })
    fireEvent.click(checkButton())
    expect(await screen.findByText(/The coach is busy right now.*Your sentence is still here/)).toBeTruthy()
    expect((field() as HTMLTextAreaElement).value).toBe(SENTENCE)
    practice.mockResolvedValueOnce({
      correct: true,
      feedback: 'Good.',
      correctedSentence: null,
      status: 'LEARNED',
    })
    fireEvent.click(checkButton())
    expect(await screen.findByText('Nicely done!')).toBeTruthy()
  })

  it('shows validation errors from the API on the field', async () => {
    practice.mockImplementation(async () => {
      throw new ApiError(400, 'Validation failed', { sentence: 'Sentence must have at least 5 words' })
    })
    setup()
    fireEvent.change(field(), { target: { value: SENTENCE } })
    fireEvent.click(checkButton())
    expect(await screen.findByText('Sentence must have at least 5 words')).toBeTruthy()
  })

  it('treats "already learned" (409) as learned', async () => {
    practice.mockImplementation(async () => {
      throw new ApiError(409, 'You have already learned this word')
    })
    const props = setup()
    fireEvent.change(field(), { target: { value: SENTENCE } })
    fireEvent.click(checkButton())
    expect(await screen.findByText('You’ve already learned this word.')).toBeTruthy()
    expect(props.onLearned).toHaveBeenCalled()
  })
})
