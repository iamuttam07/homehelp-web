import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { adminApi } from '../test/fixtures/admin'
import { hoursFromNow, seedBooking } from '../test/fixtures/bookings'
import { renderApp, userWithRole } from '../test/render'

vi.mock('../format/time', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../format/time')>()),
  userTimeZone: () => 'Europe/London',
}))

const admin = { ...userWithRole('ADMIN'), id: 'a1' }

function section(name: string) {
  return within(screen.getByRole('region', { name }))
}

describe('provider approvals', () => {
  it('lists providers waiting for review, and the other statuses on request', async () => {
    adminApi.seedProvider()
    adminApi.seedProvider({ fullName: 'Priya Shah', status: 'APPROVED' })
    const user = userEvent.setup()
    renderApp({ route: '/admin/providers', user: admin })

    const sam = await screen.findByRole('link', { name: /Sam Lee/ })
    expect(sam).toHaveAttribute('href', '/admin/providers/pv1')
    expect(within(sam).getByText('1 service')).toBeInTheDocument()
    expect(within(sam).getByText('Submitted Friday, 20 November 2026')).toBeInTheDocument()
    expect(screen.queryByText('Priya Shah')).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Approved' }))
    expect(await screen.findByRole('link', { name: /Priya Shah/ })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/admin/providers?status=APPROVED')
  })

  it('says when nobody is waiting', async () => {
    renderApp({ route: '/admin/providers', user: admin })

    expect(await screen.findByText('Nobody is waiting for review.')).toBeInTheDocument()
  })

  it('shows the whole profile and approves it', async () => {
    adminApi.seedProvider()
    const user = userEvent.setup()
    renderApp({ route: '/admin/providers/pv1', user: admin })

    expect(await screen.findByRole('heading', { name: 'Sam Lee' })).toBeInTheDocument()
    expect(screen.getByText('Waiting for review')).toBeInTheDocument()
    expect(section('About').getByText('+447700900456')).toBeInTheDocument()
    expect(section('About').getByText('3 years')).toBeInTheDocument()
    expect(section('About').getByText('Mobile barber.')).toBeInTheDocument()
    expect(section('Services').getByText("Men's haircut")).toBeInTheDocument()
    expect(section('Service area').getByText(/Up to 10 km from/)).toBeInTheDocument()
    // Ranges are sorted within a day.
    expect(
      section('Weekly hours').getByText('Saturday: 09:00–12:00, 13:00–16:00'),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Approve' }))
    expect(
      await screen.findByText(/Customers near this provider can book them/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(adminApi.find('pv1')?.status).toBe('APPROVED')
  })

  it('rejects with a required reason', async () => {
    adminApi.seedProvider()
    const user = userEvent.setup()
    renderApp({ route: '/admin/providers/pv1', user: admin })

    await user.click(await screen.findByRole('button', { name: 'Reject' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reject Sam Lee?' })
    const confirm = within(dialog).getByRole('button', { name: 'Reject' })
    expect(confirm).toBeDisabled()

    await user.type(within(dialog).getByLabelText(/Reason/), 'Please add a phone number.')
    await user.click(confirm)

    expect(await screen.findByText('Reason: Please add a phone number.')).toBeInTheDocument()
    expect(screen.getByText('Changes needed')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('warns about an incomplete profile', async () => {
    adminApi.seedProvider({
      checklist: { skills: true, serviceArea: false, availability: false },
      serviceArea: undefined,
      availability: undefined,
    })
    renderApp({ route: '/admin/providers/pv1', user: admin })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This profile is missing its service area, weekly hours.',
    )
    expect(section('Service area').getByText('Not set.')).toBeInTheDocument()
  })
})

describe('admin bookings', () => {
  it('lists every booking with customer and provider, filtered by status', async () => {
    seedBooking(hoursFromNow(48))
    seedBooking(hoursFromNow(-24), { status: 'COMPLETED' })
    const user = userEvent.setup()
    renderApp({ route: '/admin/bookings', user: admin })

    expect(await screen.findByText('2 bookings')).toBeInTheDocument()
    const links = screen.getAllByRole('link', { name: 'Leak repair for Asha Patel' })
    expect(within(links[0]).getByText('Asha Patel with Ravi Kumar · E1 6AN')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Completed' }))
    expect(await screen.findByText('1 booking')).toBeInTheDocument()
  })

  it('cancels a booking in progress with a reason', async () => {
    seedBooking(hoursFromNow(0), { status: 'IN_PROGRESS' })
    const user = userEvent.setup()
    renderApp({ route: '/bookings/bk1', user: admin })

    expect(await screen.findByRole('link', { name: '← Bookings' })).toHaveAttribute(
      'href',
      '/admin/bookings',
    )
    expect(screen.getByText('Ravi Kumar')).toBeInTheDocument()
    expect(screen.getByText('Asha Patel · +447700900123')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel booking' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this booking?' })
    await user.type(within(dialog).getByLabelText(/Reason/), 'Safety issue reported')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel booking' }))

    expect(await screen.findByText(/By the HomeHelp support/)).toBeInTheDocument()
    expect(screen.getByText(/Reason: Safety issue reported\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })

  it('offers no cancel for finished bookings', async () => {
    seedBooking(hoursFromNow(-24), { status: 'COMPLETED' })
    renderApp({ route: '/bookings/bk1', user: admin })

    expect(await screen.findByRole('heading', { name: 'Leak repair' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument()
  })
})
