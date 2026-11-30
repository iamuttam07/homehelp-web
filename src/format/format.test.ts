import { describe, expect, it } from 'vitest'

import { formatDuration, formatMoney } from './format'

describe('formatMoney', () => {
  it('formats pounds with two decimals', () => {
    expect(formatMoney(75)).toBe('£75.00')
    expect(formatMoney(56.25, 'GBP')).toBe('£56.25')
  })
})

describe('formatDuration', () => {
  it.each([
    [30, '30 min'],
    [60, '1 hr'],
    [90, '1 hr 30 min'],
    [480, '8 hr'],
  ])('formats %i minutes as "%s"', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text)
  })
})
