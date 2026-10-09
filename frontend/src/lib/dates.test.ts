import { describe, expect, it } from 'vitest'
import { addDays, formatDate, formatShortDate } from './dates'

describe('dates', () => {
  it('formats API dates without timezone shifts', () => {
    expect(formatDate('2026-10-08T23:59:00')).toBe('8 Oct 2026')
    expect(formatDate('2026-10-08')).toBe('8 Oct 2026')
    expect(formatShortDate('2026-01-31T00:10:00')).toBe('31 Jan')
  })

  it('adds days across month ends', () => {
    expect(addDays('2026-10-28T10:00:00', 7)).toBe('2026-11-04')
  })
})
