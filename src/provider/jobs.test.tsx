import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { hoursFromNow, seedBooking, setEarnings } from '../test/fixtures/bookings'
import { renderApp, userWithRole } from '../test/render'

vi.mock('../format/time', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../format/time')>()),
  userTimeZone: () => 'Europe/London',
}))

/** The provider on the seeded bookings ('p1'); the customer has a different id. */
const ravi = { ...userWithRole('PROVIDER'), id: 'p1', fullName: 'Ravi Kumar' }

function minutesFromNow(minutes: number) {
  return new Date(Date.now() + minutes * 60_000).toISOString().replace(/\.\d+Z$/, 'Z')
}

describe('jobs', () => {
  it('lists jobs with the customer and address, and filters by status', async () => {
    seedBooking(hoursFromNow(48))
    seedBooking(hoursFromNow(-24), {
      status: 'COMPLETED',
      service: { slug: 'boiler-service', name: 'Boiler service', durationMinutes: 60 },
    })
    const user = userEvent.setup()
    renderApp({ route: '/provider/jobs', user: ravi })

    const job = await screen.findByRole('link', { name: 'Leak repair for Asha Patel' })
    expect(job).toHaveAttribute('href', '/bookings/bk1')
    expect(within(job).getByText('Asha Patel · 12 Brick Lane, E1 6AN')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Boiler service for Asha Patel' })).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Completed' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('link', { name: 'Leak repair for Asha Patel' }),
      ).not.toBeInTheDocument(),
    )
  })

  it('explains that a job can only be started 30 minutes before', async () => {
    seedBooking(minutesFromNow(3 * 60))
    renderApp({ route: '/bookings/bk1', user: ravi })

    expect(await screen.findByRole('button', { name: 'Start job' })).toBeDisabled()
    expect(
      screen.getByText(/You can start this job from \d\d:\d\d, 30 minutes before it begins\./),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '← Jobs' })).toHaveAttribute('href', '/provider/jobs')
  })

  it('starts and completes a job', async () => {
    seedBooking(minutesFromNow(20))
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: ravi })

    await user.click(await screen.findByRole('button', { name: 'Start job' }))
    expect(await screen.findByText('In progress')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel job' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Mark as completed' }))
    expect(await screen.findByText('Job completed')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark as completed' })).not.toBeInTheDocument()
    expect(await screen.findByText('Not reviewed yet.')).toBeInTheDocument()
  })

  it('needs a reason to cancel a job', async () => {
    seedBooking(hoursFromNow(48))
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: ravi })

    await user.click(await screen.findByRole('button', { name: 'Cancel job' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Cancel this job?' }))
    const confirm = dialog.getByRole('button', { name: 'Cancel job' })
    expect(confirm).toBeDisabled()
    await user.type(dialog.getByLabelText(/Reason/), 'Van broke down')
    await user.click(confirm)

    expect(await screen.findByText(/By the provider.*Reason: Van broke down\./)).toBeInTheDocument()
  })

  it('does not show job actions to the customer', async () => {
    seedBooking(minutesFromNow(20))
    renderApp({ route: '/bookings/bk1', user: userWithRole('CUSTOMER') })

    expect(await screen.findByRole('button', { name: 'Cancel booking' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start job' })).not.toBeInTheDocument()
  })
})

describe('earnings', () => {
  it('shows net earnings, what was earned, commission, and upcoming work', async () => {
    setEarnings({
      currency: 'GBP',
      completedJobs: 1,
      lateCancellations: 1,
      earnedAmount: 93.75,
      commissionPercent: 20,
      commission: 18.75,
      netEarnings: 75,
      upcomingJobs: 2,
      upcomingAmount: 150,
    })
    renderApp({ route: '/provider/earnings', user: ravi })

    expect(await screen.findByLabelText('Net earnings')).toHaveTextContent('£75.00')
    expect(screen.getByLabelText('Earned')).toHaveTextContent(
      '£93.751 completed job, 1 late-cancellation fee',
    )
    expect(screen.getByLabelText('Commission')).toHaveTextContent('£18.7520% kept by HomeHelp')
    expect(screen.getByLabelText('Upcoming')).toHaveTextContent('£150.002 paid jobs not done yet')
  })
})

describe('reviews', () => {
  it('shows the average rating and each review', async () => {
    seedBooking(hoursFromNow(-48), {
      status: 'COMPLETED',
      reviewed: { rating: 5, comment: 'Brilliant' },
    } as never)
    seedBooking(hoursFromNow(-72), { status: 'COMPLETED', reviewed: { rating: 4 } } as never)
    renderApp({ route: '/provider/reviews', user: ravi })

    expect(await screen.findByLabelText('Average 4.5 out of 5')).toBeInTheDocument()
    expect(screen.getByText('from 2 reviews')).toBeInTheDocument()
    expect(screen.getAllByLabelText('Review from Asha')).toHaveLength(2)
    expect(screen.getByText('Brilliant')).toBeInTheDocument()
  })

  it('says when there are no reviews yet', async () => {
    renderApp({ route: '/provider/reviews', user: ravi })

    expect(await screen.findByText(/No reviews yet/)).toBeInTheDocument()
  })
})
