import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { hoursFromNow, seedBooking } from '../test/fixtures/bookings'
import { notificationsApi } from '../test/fixtures/notifications'
import { renderApp, userWithRole } from '../test/render'
import { POLL_MS } from './queries'

vi.mock('../format/time', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../format/time')>()),
  userTimeZone: () => 'Europe/London',
}))

const customer = { ...userWithRole('CUSTOMER'), id: '00000000-0000-0000-0000-000000000001' }

function bell() {
  return within(screen.getByRole('banner')).getByRole('link', { name: /^Notifications/ })
}

afterEach(() => {
  vi.useRealTimers()
})

describe('notification bell', () => {
  it('shows the unread count', async () => {
    notificationsApi.add()
    notificationsApi.add({ read: true })
    notificationsApi.add()
    renderApp({ user: customer })

    await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications, 2 unread'))
    expect(bell()).toHaveAttribute('href', '/notifications')
  })

  it('caps the badge at 9+', async () => {
    for (let i = 0; i < 12; i++) notificationsApi.add()
    renderApp({ user: customer })

    expect(await screen.findByText('9+')).toBeInTheDocument()
  })

  it('checks again every 30 seconds, and refreshes the booking on screen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    seedBooking(hoursFromNow(48))
    renderApp({ route: '/bookings/bk1', user: customer })
    expect(await screen.findByText('Confirmed')).toBeInTheDocument()
    expect(bell()).toHaveAccessibleName('Notifications')

    // Meanwhile, the provider cancels (changed directly in the fake API's booking store).
    const res = await fetch('http://localhost:8080/api/provider/bookings/bk1/cancel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Van broke down' }),
    })
    expect(res.ok).toBe(true)
    notificationsApi.add({ type: 'BOOKING_CANCELLED', title: 'Booking cancelled' })

    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications, 1 unread'))
    expect(await screen.findByText(/By the provider/)).toBeInTheDocument()
  })

  it('is not shown to visitors', () => {
    renderApp({ user: null })

    expect(
      within(screen.getByRole('banner')).queryByRole('link', { name: /^Notifications/ }),
    ).not.toBeInTheDocument()
  })
})

describe('notifications page', () => {
  it('lists notifications newest first, with links to what they are about', async () => {
    notificationsApi.add({ title: 'Booking confirmed', read: true })
    notificationsApi.add({
      type: 'PROVIDER_APPROVED',
      title: 'You are approved',
      body: 'Customers can now book you.',
      bookingId: undefined,
    })
    renderApp({ route: '/notifications', user: customer })

    const items = await screen.findAllByRole('article')
    expect(items.map((i) => i.getAttribute('aria-label'))).toEqual([
      'You are approved (unread)',
      'Booking confirmed',
    ])
    expect(within(items[0]).getByRole('link', { name: 'You are approved' })).toHaveAttribute(
      'href',
      '/provider/onboarding',
    )
    expect(within(items[1]).getByRole('link', { name: 'Booking confirmed' })).toHaveAttribute(
      'href',
      '/bookings/bk1',
    )
    expect(within(items[1]).getByText('Friday, 20 November 2026, 09:00')).toBeInTheDocument()
  })

  it('marks one as read, and opening one marks it read too', async () => {
    seedBooking(hoursFromNow(48))
    notificationsApi.add({ title: 'Booking confirmed' })
    notificationsApi.add({ title: 'Booking rescheduled', type: 'BOOKING_RESCHEDULED' })
    const user = userEvent.setup()
    renderApp({ route: '/notifications', user: customer })

    const rescheduled = await screen.findByRole('article', { name: 'Booking rescheduled (unread)' })
    await user.click(within(rescheduled).getByRole('button', { name: 'Mark as read' }))
    expect(await screen.findByRole('article', { name: 'Booking rescheduled' })).toBeInTheDocument()
    await waitFor(() => expect(bell()).toHaveAccessibleName('Notifications, 1 unread'))

    await user.click(screen.getByRole('link', { name: 'Booking confirmed' }))
    expect(await screen.findByRole('heading', { name: 'Leak repair' })).toBeInTheDocument()
    expect(notificationsApi.all.every((n) => n.read)).toBe(true)
  })

  it('marks all as read and filters to unread', async () => {
    notificationsApi.add({ title: 'Booking confirmed' })
    notificationsApi.add({ title: 'Job started', type: 'BOOKING_STARTED', read: true })
    const user = userEvent.setup()
    renderApp({ route: '/notifications', user: customer })

    await user.click(await screen.findByRole('radio', { name: 'Unread (1)' }))
    expect(
      await screen.findByRole('article', { name: 'Booking confirmed (unread)' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('article', { name: 'Job started' })).not.toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/notifications?show=unread')

    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(await screen.findByText("You're all caught up.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
  })

  it('says when there are none', async () => {
    renderApp({ route: '/notifications', user: customer })

    expect(await screen.findByText(/No notifications yet/)).toBeInTheDocument()
  })
})
