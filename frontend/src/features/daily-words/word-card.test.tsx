import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { DailyWord } from '@/api/types'
import { TodayHeader } from './today-header'
import { WordCard } from './word-card'

const word = (overrides: Partial<DailyWord> = {}): DailyWord => ({
  id: 1,
  word: 'walk you through',
  meaning: 'to explain something step by step',
  exampleSentence: 'Let me walk you through the architecture.',
  level: 'B1',
  category: 'INTERVIEW',
  assignedDate: '2026-10-09',
  status: 'PENDING',
  userSentence: null,
  learnedAt: null,
  ...overrides,
})

const speech = (supported = true) => ({ playing: null, supported, toggle: vi.fn() })

describe('WordCard', () => {
  it('shows the word, level, category, meaning and example, and opens practice', () => {
    const onPractise = vi.fn()
    const w = word()
    render(<WordCard word={w} speech={speech()} onPractise={onPractise} />)
    expect(screen.getByRole('heading', { name: 'walk you through' })).toBeTruthy()
    expect(screen.getByText('Interview')).toBeTruthy()
    expect(screen.getByText('B1')).toBeTruthy()
    expect(screen.getByText('to explain something step by step')).toBeTruthy()
    expect(screen.getByText(/Let me walk you through the architecture/)).toBeTruthy()
    expect(screen.getByText('To practise')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Practise/ }))
    expect(onPractise).toHaveBeenCalledWith(w)
  })

  it('reads the word and the example aloud', () => {
    const s = speech()
    render(<WordCard word={word()} speech={s} onPractise={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Hear “walk you through”' }))
    expect(s.toggle).toHaveBeenCalledWith('1-word', 'walk you through')
    fireEvent.click(screen.getByRole('button', { name: 'Hear the example' }))
    expect(s.toggle).toHaveBeenCalledWith('1-example', 'Let me walk you through the architecture.')
  })

  it('hides speaker buttons without speech support', () => {
    render(<WordCard word={word()} speech={speech(false)} onPractise={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Hear/ })).toBeNull()
  })

  it('a learned word shows the badge and the user’s sentence instead of Practise', () => {
    render(
      <WordCard
        word={word({ status: 'LEARNED', userSentence: 'Let me walk you through our release.' })}
        speech={speech()}
        onPractise={vi.fn()}
      />,
    )
    expect(screen.getByText('Learned')).toBeTruthy()
    expect(screen.getByText('Let me walk you through our release.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Practise/ })).toBeNull()
  })
})

describe('TodayHeader', () => {
  const words = [
    word({ id: 1, status: 'LEARNED' }),
    word({ id: 2, word: 'trade-off' }),
    word({ id: 3, word: 'catch up' }),
  ]

  it('shows progress and offers the next word', () => {
    const onPractiseNext = vi.fn()
    render(<TodayHeader date="2026-10-09" words={words} celebrate={false} onPractiseNext={onPractiseNext} />)
    expect(screen.getByText('Friday, 9 October')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1')
    fireEvent.click(screen.getByRole('button', { name: /Practise “trade-off”/ }))
    expect(onPractiseNext).toHaveBeenCalledWith(words[1])
  })

  it('celebrates when everything is learned', () => {
    const done = words.map((w) => ({ ...w, status: 'LEARNED' as const }))
    render(<TodayHeader date="2026-10-09" words={done} celebrate onPractiseNext={vi.fn()} />)
    expect(screen.getByRole('heading', { name: /All five learned/ })).toBeTruthy()
    expect(screen.getByText('Streak safe')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Practise/ })).toBeNull()
  })
})
