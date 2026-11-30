import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { formatCountdown, useCountdown } from './useCountdown'

function Countdown({ until }: { until?: string }) {
  return <output>{formatCountdown(useCountdown(until))}</output>
}

describe('useCountdown', () => {
  afterEach(() => vi.useRealTimers())

  it('counts down from the time the deadline was set, not from when the page loaded', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T09:00:00.000Z'))
    const { rerender } = render(<Countdown />)

    // Two minutes of browsing, then a 10-minute hold starts.
    vi.setSystemTime(new Date('2026-11-30T09:02:00.400Z'))
    rerender(<Countdown until="2026-11-30T09:12:00.400Z" />)
    expect(screen.getByRole('status')).toHaveTextContent('10:00')

    act(() => vi.advanceTimersByTime(61_000))
    expect(screen.getByRole('status')).toHaveTextContent('8:59')

    act(() => vi.advanceTimersByTime(10 * 60_000))
    expect(screen.getByRole('status')).toHaveTextContent('0:00')
  })
})
