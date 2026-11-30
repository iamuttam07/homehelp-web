import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { seedAddresses } from '../test/fixtures/account'
import { bookingApi, londonInstant } from '../test/fixtures/booking'
import { renderApp, userWithRole } from '../test/render'

// Show times as a customer in London would see them, whatever zone the test machine is in.
vi.mock('../format/time', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../format/time')>()),
  userTimeZone: () => 'Europe/London',
}))

const asha = userWithRole('CUSTOMER')
const HOME = {
  label: 'Home',
  line1: '12 Brick Lane',
  city: 'London',
  postcode: 'E1 6AN',
  countryCode: 'GB',
  latitude: 51.52,
  longitude: -0.07,
}

/** Tomorrow's YYYY-MM-DD in London (the second day button). */
function tomorrow() {
  const london = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())
  return new Date(Date.parse(`${london}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)
}

async function openBooking(slug = 'leak-repair') {
  const user = userEvent.setup()
  renderApp({ route: `/book/${slug}`, user: asha })
  await screen.findByRole('heading', { name: /^Book / })
  return user
}

async function chooseTomorrow(user: ReturnType<typeof userEvent.setup>) {
  const days = within(await screen.findByRole('radiogroup', { name: 'Date' })).getAllByRole('radio')
  await user.click(days[1])
}

describe('booking a service', () => {
  it('books a held time and shows the confirmation', async () => {
    seedAddresses([HOME])
    const user = await openBooking()

    expect(screen.getByRole('heading', { name: 'Book Leak repair' })).toBeInTheDocument()
    expect(await screen.findByRole('radio', { name: /Home · Default/ })).toBeChecked()
    await chooseTomorrow(user)
    await user.click(await screen.findByRole('radio', { name: '09:30' }))

    expect(await screen.findByText('09:30–10:30')).toBeInTheDocument()
    // Never more than the full ten minutes.
    expect(screen.getByText(/^Held for (10:00|9:5\d)$/)).toBeInTheDocument()
    await user.type(
      screen.getByLabelText('Notes for the provider (optional)'),
      'Leak under the sink',
    )
    await user.click(screen.getByRole('button', { name: /Confirm booking · £75.00/ }))

    expect(await screen.findByText('Booking confirmed')).toBeInTheDocument()
    expect(screen.getByText(/09:30–10:30/)).toBeInTheDocument()
    expect(screen.getByText('Provider: Ravi Kumar')).toBeInTheDocument()
    expect(screen.getByText('Paid £75.00 · ref sim_abc123')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View booking' })).toHaveAttribute(
      'href',
      '/bookings/b1',
    )

    const slotsQuery = bookingApi.requests.slots[0]
    expect(Object.fromEntries(slotsQuery)).toEqual({
      service: 'leak-repair',
      date: tomorrow(),
      addressId: 'a1',
      timeZone: 'Europe/London',
    })
    expect(bookingApi.requests.holds).toEqual([
      {
        service: 'leak-repair',
        addressId: 'a1',
        start: londonInstant(tomorrow(), '09:30'),
        timeZone: 'Europe/London',
      },
    ])
    expect(bookingApi.requests.bookings).toEqual([{ holdId: 'h1', notes: 'Leak under the sink' }])
    // A booked hold is used up, not released.
    expect(bookingApi.released).toEqual([])
  })

  it('lets a customer without addresses add one first', async () => {
    const user = await openBooking()

    expect(
      await screen.findByText('Add the address where the service should happen.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('radiogroup', { name: 'Date' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add an address' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Add address' }))
    await user.type(dialog.getByLabelText('Address line 1'), '12 Brick Lane')
    await user.type(dialog.getByLabelText('City'), 'London')
    await user.type(dialog.getByLabelText('Postcode'), 'E1 6AN')
    await user.click(dialog.getByRole('button', { name: 'Pin Shoreditch' }))
    await user.click(dialog.getByRole('button', { name: 'Save address' }))

    expect(await screen.findByRole('radiogroup', { name: 'Date' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Address · Default/ })).toBeChecked()
  })

  it('says when a time was just taken and refreshes the times', async () => {
    seedAddresses([HOME])
    const user = await openBooking()
    await chooseTomorrow(user)
    await screen.findByRole('radio', { name: '09:00' })
    bookingApi.take(londonInstant(tomorrow(), '09:00'))

    await user.click(screen.getByRole('radio', { name: '09:00' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('That time was just taken')
    await waitFor(() =>
      expect(screen.queryByRole('radio', { name: '09:00' })).not.toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: /Confirm booking/ })).not.toBeInTheDocument()
  })

  it('stops confirming when the hold runs out', async () => {
    seedAddresses([HOME])
    bookingApi.holdFor(1000)
    const user = await openBooking()
    await chooseTomorrow(user)
    await user.click(await screen.findByRole('radio', { name: '10:00' }))

    expect(
      await screen.findByText(
        'Your hold has expired. Please pick a time again.',
        {},
        { timeout: 3000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Confirm booking/ })).toBeDisabled()
  })

  it('goes back to the times when the hold vanished before confirming', async () => {
    seedAddresses([HOME])
    bookingApi.failBooking(404, 'slot-hold-not-found')
    const user = await openBooking()
    await chooseTomorrow(user)
    await user.click(await screen.findByRole('radio', { name: '09:00' }))
    await user.click(await screen.findByRole('button', { name: /Confirm booking/ }))

    expect(await screen.findByRole('alert')).toHaveTextContent('no longer available')
    expect(screen.queryByRole('button', { name: /Confirm booking/ })).not.toBeInTheDocument()
  })

  it('lets the held time go when the date changes', async () => {
    seedAddresses([HOME])
    const user = await openBooking()
    await chooseTomorrow(user)
    await user.click(await screen.findByRole('radio', { name: '09:00' }))
    await screen.findByRole('button', { name: /Confirm booking/ })

    const days = within(screen.getByRole('radiogroup', { name: 'Date' })).getAllByRole('radio')
    await user.click(days[2])

    await waitFor(() => expect(bookingApi.released).toEqual(['h1']))
    expect(screen.queryByRole('button', { name: /Confirm booking/ })).not.toBeInTheDocument()
  })

  it('says when a day has no free times', async () => {
    seedAddresses([HOME])
    bookingApi.noSlotsOn(tomorrow())
    const user = await openBooking()
    await chooseTomorrow(user)

    expect(
      await screen.findByText('No free times on this day. Please try another date.'),
    ).toBeInTheDocument()
  })

  it('shows "not found" for an unknown service', async () => {
    renderApp({ route: '/book/time-travel', user: asha })

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
