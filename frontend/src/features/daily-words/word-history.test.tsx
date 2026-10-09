import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WordHistory } from './word-history'

const history = vi.fn()
vi.mock('@/api/endpoints', () => ({ dailyWordsApi: { history: (...args: unknown[]) => history(...args) } }))

const page = (content: object[], totalElements = content.length) => ({
  content,
  page: 0,
  size: 20,
  totalElements,
  totalPages: totalElements > 0 ? 1 : 0,
})

const learned = {
  id: 1,
  word: 'trade-off',
  meaning: 'a balance between two things',
  exampleSentence: null,
  level: 'B1',
  category: 'TECH',
  assignedDate: '2026-03-02',
  status: 'LEARNED',
  userSentence: 'Every design is a trade-off.',
  learnedAt: '2026-10-08T10:00:00',
}
const pending = {
  ...learned,
  id: 2,
  word: 'catch up',
  meaning: 'to share news',
  category: 'EVERYDAY',
  status: 'PENDING',
  userSentence: null,
  learnedAt: null,
}

function renderHistory(onShowToday = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <WordHistory onShowToday={onShowToday} />
    </QueryClientProvider>,
  )
  return onShowToday
}

describe('WordHistory', () => {
  beforeEach(() => {
    history.mockReset()
  })

  it('lists words with level, category, date, status and the learned sentence', async () => {
    history.mockResolvedValue(page([learned, pending]))
    renderHistory()
    expect(await screen.findByText('trade-off')).toBeTruthy()
    expect(screen.getByText('“Every design is a trade-off.”')).toBeTruthy()
    expect(screen.getByText('Tech')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '2 Mar 2026' })).toBeTruthy()
    expect(screen.getByText('To practise', { selector: 'span' })).toBeTruthy()
  })

  it('filters by status through the API and resets to the first page', async () => {
    history.mockResolvedValue(page([learned, pending]))
    renderHistory()
    await screen.findByText('trade-off')
    history.mockResolvedValue(page([learned]))
    fireEvent.click(screen.getByRole('button', { name: 'Learned' }))
    await waitFor(() =>
      expect(history).toHaveBeenLastCalledWith({ status: 'LEARNED', page: 0, size: 20 }, expect.anything()),
    )
    await waitFor(() => expect(screen.queryByText('catch up')).toBeNull())
  })

  it('searches the loaded page', async () => {
    history.mockResolvedValue(page([learned, pending]))
    renderHistory()
    await screen.findByText('trade-off')
    fireEvent.change(screen.getByRole('searchbox', { name: /Search words/ }), { target: { value: 'news' } })
    expect(screen.queryByText('trade-off')).toBeNull()
    expect(screen.getByText('catch up')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox', { name: /Search words/ }), { target: { value: 'zzz' } })
    expect(screen.getByText(/No words on this page match/)).toBeTruthy()
  })

  it('welcomes new users with a way to today’s words', async () => {
    history.mockResolvedValue(page([], 0))
    const onShowToday = renderHistory()
    expect(await screen.findByText('Your word collection starts today')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'See today’s words' }))
    expect(onShowToday).toHaveBeenCalled()
  })
})
