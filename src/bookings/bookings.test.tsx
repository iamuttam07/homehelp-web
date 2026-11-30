import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { londonInstant } from '../test/fixtures/booking'
import { hoursFromNow, seedBooking } from '../test/fixtures/bookings'
import { renderApp, userWithRole } from '../test/render'

vi.mock('../format/time', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../format/time')>()),
  userTimeZone: () => 'Europe/London',
}))

const asha = userWithRole('CUSTOMER')
const location = () => screen.getByTestId('location').textContent

/** A London date `days` from today. */
function inDays(days: number) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())
  return new Date(Date.parse(`${today}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

function field(label: string) {
  return screen.getByText(label).nextElementSibling?.textContent
}

describe('my bookings', () => {
  it('lists bookings soonest first and filters by status', async () => {
    seedBooking(londonInstant(inDays(5), '09:00'))
    seedBooking(londonInstant(inDays(2), '10:00'), {
      service: { slug: 'deep-clean', name: 'Deep clean', durationMinutes: 240 },
    })
    seedBooking(londonInstant(inDays(3), '11:00'), {
      status: 'CANCELLED',
      service: { slug: 'oven-clean', name: 'Oven clean', durationMinutes: 90 },
    })
    const user = userEvent.setup()
    renderApp({ route: '/bookings', user: asha })

    const cards = await screen.findAllByRole('link', { name: /clean|repair/i })
    expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual([
      'Deep clean',
      'Oven clean',
      'Leak repair',
    ])
    expect(
      within(screen.getByRole('link', { name: 'Oven clean' })).getByText('Cancelled'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Cancelled' }))
    await waitFor(() => expect(location()).toBe('/bookings?status=CANCELLED'))
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Leak repair' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('link', { name: 'Oven clean' })).toHaveAttribute(
      'href',
      '/bookings/bk3',
    )

    await user.click(screen.getByRole('radio', { name: 'Completed' }))
    expect(await screen.findByText('No bookings with this status.')).toBeInTheDocument()
  })

  it('invites a customer without bookings to browse', async () => {
    renderApp({ route: '/bookings', user: asha })

    expect(await screen.findByText('You have no bookings yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse services' })).toHaveAttribute(
      'href',
      '/services',
    )
  })
})

describe('booking detail', () => {
  it('shows when, where, payment, and history', async () => {
    seedBooking(londonInstant('2030-01-07', '09:00'), { notes: 'Leak under the sink' })
    renderApp({ route: '/bookings/bk1', user: asha })

    expect(await screen.findByRole('heading', { name: 'Leak repair' })).toBeInTheDocument()
    expect(field('When')).toBe('Monday, 7 January 2030, 09:00–10:00')
    expect(field('Where')).toBe('12 Brick Lane, London, E1 6AN')
    expect(field('Provider')).toBe('Ravi Kumar')
    expect(field('Notes')).toBe('Leak under the sink')
    expect(field('Status')).toBe('Paid')
    expect(field('Reference')).toBe('sim_test')
    expect(screen.getByText('Booked')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← My bookings' })).toHaveAttribute('href', '/bookings')
  })

  it('cancels for free well ahead of the start', async () => {
    seedBooking(hoursFromNow(72))
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: asha })

    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Cancel booking?' }))
    expect(
      dialog.getByText("Free cancellation: you'll get the full £75.00 back."),
    ).toBeInTheDocument()
    await user.type(dialog.getByLabelText('Reason (optional)'), 'Fixed it myself')
    await user.click(dialog.getByRole('button', { name: 'Cancel booking' }))

    expect(
      await screen.findByText(/By the customer.*Reason: Fixed it myself\./),
    ).toBeInTheDocument()
    expect(field('Status')).toBe('Refunded')
    expect(field('Refunded amount')).toBe('£75.00')
    expect(screen.queryByRole('button', { name: 'Reschedule' })).not.toBeInTheDocument()
  })

  it('warns about the late fee within 24 hours, and charges it', async () => {
    seedBooking(hoursFromNow(5))
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: asha })

    await user.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Cancel booking?' }))
    expect(
      dialog.getByText(/25% late fee applies: you'll pay £18.75 and get £56.25 back/),
    ).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Cancel booking' }))

    expect(await screen.findByText(/Late cancellation: a 25% fee applied/)).toBeInTheDocument()
    expect(field('Status')).toBe('Partly refunded')
    expect(field('Refunded amount')).toBe('£56.25')
  })

  it('reschedules to a new time', async () => {
    seedBooking(londonInstant(inDays(4), '09:00'))
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: asha })

    await user.click(await screen.findByRole('button', { name: 'Reschedule' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Reschedule booking' }))
    await user.click(dialog.getAllByRole('radio')[4]) // the same day, four days ahead
    expect(await dialog.findByRole('radio', { name: '09:00 (current)' })).toBeDisabled()
    await user.click(dialog.getByRole('radio', { name: '11:00' }))
    await user.click(dialog.getByRole('button', { name: 'Move to 11:00' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(field('When')).toMatch(/11:00–12:00$/)
    expect(field('Times rescheduled')).toBe('1 of 2 times')
    expect(screen.getByText('Rescheduled')).toBeInTheDocument()
  })

  it('explains why rescheduling is closed', async () => {
    seedBooking(hoursFromNow(5))
    seedBooking(hoursFromNow(72), { rescheduleCount: 2 })
    renderApp({ route: '/bookings/bk1', user: asha })
    expect(
      await screen.findByText('Rescheduling closes 24 hours before the start.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reschedule' })).toBeDisabled()
  })

  it('stops a third reschedule', async () => {
    seedBooking(hoursFromNow(72), { rescheduleCount: 2 })
    renderApp({ route: '/bookings/bk1', user: asha })

    expect(
      await screen.findByText('This booking has already been rescheduled 2 times.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reschedule' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeEnabled()
  })

  it('lets the customer review a completed job once', async () => {
    seedBooking(hoursFromNow(-48), { status: 'COMPLETED' })
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: asha })

    expect(await screen.findByText('How was Ravi Kumar?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submit review' })).toBeDisabled()
    // Users click the star picture: the <label> for the visually hidden radio input.
    const fourStars = screen.getByRole('radio', { name: '4 stars' })
    await user.click(document.querySelector(`label[for="${fourStars.id}"]`)!)
    await user.type(screen.getByLabelText('Comment (optional)'), 'Quick and tidy')
    await user.click(screen.getByRole('button', { name: 'Submit review' }))

    expect(await screen.findByLabelText('Rated 4 out of 5')).toBeInTheDocument()
    expect(screen.getByText('Quick and tidy')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Submit review' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('shows the provider the customer, without customer actions', async () => {
    seedBooking(hoursFromNow(72), {
      provider: { id: '00000000-0000-0000-0000-0000000000aa', fullName: 'Ravi Kumar' },
    })
    renderApp({
      route: '/bookings/bk1',
      user: { ...userWithRole('PROVIDER'), id: '00000000-0000-0000-0000-0000000000aa' },
    })

    expect(await screen.findByRole('heading', { name: 'Leak repair' })).toBeInTheDocument()
    expect(field('Customer')).toBe('Asha Patel · +447700900123')
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '← My bookings' })).not.toBeInTheDocument()
  })

  it('shows "not found" for an unknown booking', async () => {
    renderApp({ route: '/bookings/nope', user: asha })

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
