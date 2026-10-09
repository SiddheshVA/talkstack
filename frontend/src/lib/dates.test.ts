import { describe, expect, it } from 'vitest'
import { addDays, formatDate, formatLongDate, formatShortDate, relativeDay, todayInAppZone } from './dates'

describe('dates', () => {
  it('formats API dates without timezone shifts', () => {
    expect(formatDate('2026-10-08T23:59:00')).toBe('8 Oct 2026')
    expect(formatDate('2026-10-08')).toBe('8 Oct 2026')
    expect(formatShortDate('2026-01-31T00:10:00')).toBe('31 Jan')
    expect(formatLongDate('2026-10-09')).toBe('Friday, 9 October')
  })

  it('uses the Asia/Kolkata day for "today"', () => {
    // 20:00 UTC on 8 Oct is already 9 Oct in India
    expect(todayInAppZone(new Date('2026-10-08T20:00:00Z'))).toBe('2026-10-09')
    expect(relativeDay('2026-10-09', '2026-10-09')).toBe('Today')
    expect(relativeDay('2026-10-08T10:00:00', '2026-10-09')).toBe('Yesterday')
    expect(relativeDay('2026-10-01', '2026-10-09')).toBe('1 Oct 2026')
  })

  it('adds days across month ends', () => {
    expect(addDays('2026-10-28T10:00:00', 7)).toBe('2026-11-04')
  })
})
