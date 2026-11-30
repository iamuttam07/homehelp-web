import { describe, expect, it } from 'vitest'

import { formatDay, formatLongDate, formatTime, isoDate, nextDays } from './time'

describe('time helpers', () => {
  it('lists the next days in the user’s zone, across a clock change', () => {
    // 23:30 UTC on Sat 30 March 2030 is already Sunday in Paris, the day the clocks go forward.
    const now = new Date('2030-03-30T23:30:00Z')
    expect(nextDays(3, 'Europe/Paris', now)).toEqual(['2030-03-31', '2030-04-01', '2030-04-02'])
    expect(nextDays(2, 'Europe/London', now)).toEqual(['2030-03-30', '2030-03-31'])
  })

  it('formats times and dates in a given zone', () => {
    const nine = '2026-11-30T09:00:00Z'
    expect(formatTime(nine, 'Europe/London')).toBe('09:00')
    expect(formatTime(nine, 'Europe/Paris')).toBe('10:00')
    expect(isoDate(new Date('2026-11-30T23:30:00Z'), 'Asia/Tokyo')).toBe('2026-12-01')
    expect(formatDay('2026-11-30')).toMatch(/^Mon,? 30 Nov$/)
    expect(formatLongDate(nine, 'Europe/London')).toBe('Monday, 30 November 2026')
  })
})
