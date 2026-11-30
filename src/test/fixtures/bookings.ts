import { http, HttpResponse } from 'msw'

import type { Booking } from '../../bookings/queries'
import { problem } from '../problem'
import { londonInstant } from './booking'

const API = 'http://localhost:8080'
const CUSTOMER_ID = '00000000-0000-0000-0000-000000000001'

type Stored = Booking & { reviewed?: { rating: number; comment?: string } }

let bookings: Stored[] = []

export function resetBookings() {
  bookings = []
  earnings = {}
}

function plusMinutes(iso: string, minutes: number) {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString().replace('.000', '')
}

/** Adds a leak-repair booking for the test customer, starting at {@code start}. */
export function seedBooking(start: string, overrides: Partial<Booking> = {}): Booking {
  const booking: Stored = {
    id: `bk${bookings.length + 1}`,
    status: 'CONFIRMED',
    service: { slug: 'leak-repair', name: 'Leak repair', durationMinutes: 60 },
    price: { amount: 75, currency: 'GBP' },
    start,
    end: plusMinutes(start, 60),
    address: { line1: '12 Brick Lane', city: 'London', postcode: 'E1 6AN', countryCode: 'GB' },
    customer: { id: CUSTOMER_ID, fullName: 'Asha Patel', phone: '+447700900123' },
    provider: { id: 'p1', fullName: 'Ravi Kumar' },
    rescheduleCount: 0,
    payment: {
      status: 'PAID',
      amount: 75,
      refundedAmount: 0,
      currency: 'GBP',
      reference: 'sim_test',
    },
    createdAt: new Date().toISOString(),
    history: [
      { type: 'CREATED', to: 'CONFIRMED', byRole: 'CUSTOMER', at: new Date().toISOString() },
    ],
    ...overrides,
  }
  bookings.push(booking)
  return booking
}

/** An ISO start time {@code hours} from now, on the hour. */
export function hoursFromNow(hours: number): string {
  const d = new Date(Date.now() + hours * 3_600_000)
  d.setUTCMinutes(0, 0, 0)
  return d.toISOString().replace('.000', '')
}

const find = (id: unknown) => bookings.find((b) => b.id === id)

/** Fake earnings returned by GET /api/provider/earnings; set per test. */
let earnings: Record<string, unknown> = {}
export function setEarnings(value: Record<string, unknown>) {
  earnings = value
}

type HistoryEntry = NonNullable<Booking['history']>[number]

function event(
  type: HistoryEntry['type'],
  from: HistoryEntry['from'],
  to: HistoryEntry['to'],
  byRole: HistoryEntry['byRole'],
  details?: string,
): HistoryEntry {
  return { type, from, to, byRole, at: new Date().toISOString(), details }
}

/** The backend's booking rules, enough for the screens' tests. */
export const bookingsHandlers = [
  http.get(`${API}/api/bookings`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const status = query.get('status')
    const page = Number(query.get('page') ?? 0)
    const size = Number(query.get('size') ?? 20)
    const matches = bookings
      .filter((b) => !status || b.status === status)
      .sort((a, b) => a.start!.localeCompare(b.start!))
    return HttpResponse.json({
      items: matches
        .slice(page * size, page * size + size)
        .map((b) => ({ ...b, history: undefined })),
      page,
      size,
      totalItems: matches.length,
      totalPages: Math.ceil(matches.length / size),
      hasNext: (page + 1) * size < matches.length,
    })
  }),

  http.get(`${API}/api/bookings/:id`, ({ params }) => {
    const booking = find(params.id)
    return booking ? HttpResponse.json(booking) : problem(404, 'booking-not-found')
  }),

  http.post(`${API}/api/bookings/:id/cancel`, async ({ params, request }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    if (booking.status !== 'CONFIRMED') return problem(409, 'invalid-booking-transition')
    const body = (await request.json().catch(() => ({}))) as { reason?: string }
    const late = Date.parse(booking.start!) - Date.now() < 24 * 3_600_000
    const amount = booking.payment!.amount!
    const refund = late ? amount - Math.round(amount * 25) / 100 : amount
    Object.assign(booking, {
      status: 'CANCELLED',
      cancellation: { at: new Date().toISOString(), byRole: 'CUSTOMER', reason: body.reason, late },
      payment: {
        ...booking.payment,
        status: late ? 'PARTIALLY_REFUNDED' : 'REFUNDED',
        refundedAmount: refund,
      },
    })
    booking.history!.push({
      type: 'CANCELLED',
      from: 'CONFIRMED',
      to: 'CANCELLED',
      byRole: 'CUSTOMER',
      at: new Date().toISOString(),
      details: late ? 'Late cancellation' : undefined,
    })
    return HttpResponse.json(booking)
  }),

  http.get(`${API}/api/bookings/:id/slots`, ({ params, request }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    const date = new URL(request.url).searchParams.get('date')!
    const slots = ['09:00', '10:00', '11:00']
      .map((t) => londonInstant(date, t))
      .map((start) => ({ start, end: plusMinutes(start, 60), availableProviders: 1 }))
    return HttpResponse.json({ service: booking.service, date, timeZone: 'Europe/London', slots })
  }),

  http.post(`${API}/api/bookings/:id/reschedule`, async ({ params, request }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    if (Date.parse(booking.start!) - Date.now() < 24 * 3_600_000)
      return problem(409, 'too-late-to-reschedule')
    if ((booking.rescheduleCount ?? 0) >= 2) return problem(409, 'reschedule-limit-reached')
    const { start } = (await request.json()) as { start: string }
    const from = booking.start
    Object.assign(booking, {
      start,
      end: plusMinutes(start, 60),
      rescheduleCount: (booking.rescheduleCount ?? 0) + 1,
    })
    booking.history!.push({
      type: 'RESCHEDULED',
      from: 'CONFIRMED',
      to: 'CONFIRMED',
      byRole: 'CUSTOMER',
      at: new Date().toISOString(),
      details: `Moved from ${from} to ${start}`,
    })
    return HttpResponse.json(booking)
  }),

  http.get(`${API}/api/bookings/:id/review`, ({ params }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    return booking.reviewed
      ? HttpResponse.json({
          bookingId: booking.id,
          ...booking.reviewed,
          customerFirstName: 'Asha',
          serviceName: 'Leak repair',
        })
      : problem(404, 'review-not-found')
  }),

  http.post(`${API}/api/bookings/:id/review`, async ({ params, request }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    if (booking.status !== 'COMPLETED') return problem(409, 'booking-not-completed')
    if (booking.reviewed) return problem(409, 'already-reviewed')
    booking.reviewed = (await request.json()) as { rating: number; comment?: string }
    return HttpResponse.json({ bookingId: booking.id, ...booking.reviewed }, { status: 201 })
  }),

  // --- provider side ---

  http.get(`${API}/api/provider/bookings`, ({ request }) => {
    const status = new URL(request.url).searchParams.get('status')
    const items = bookings
      .filter((b) => !status || b.status === status)
      .sort((a, b) => a.start!.localeCompare(b.start!))
    return HttpResponse.json({
      items,
      page: 0,
      size: 10,
      totalItems: items.length,
      totalPages: 1,
      hasNext: false,
    })
  }),

  http.post(`${API}/api/provider/bookings/:id/start`, ({ params }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    if (booking.status !== 'CONFIRMED') return problem(409, 'invalid-booking-transition')
    if (Date.parse(booking.start!) - Date.now() > 30 * 60_000)
      return problem(409, 'too-early-to-start')
    booking.status = 'IN_PROGRESS'
    booking.history!.push(event('STARTED', 'CONFIRMED', 'IN_PROGRESS', 'PROVIDER'))
    return HttpResponse.json(booking)
  }),

  http.post(`${API}/api/provider/bookings/:id/complete`, ({ params }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    if (booking.status !== 'IN_PROGRESS') return problem(409, 'invalid-booking-transition')
    booking.status = 'COMPLETED'
    booking.history!.push(event('COMPLETED', 'IN_PROGRESS', 'COMPLETED', 'PROVIDER'))
    return HttpResponse.json(booking)
  }),

  http.post(`${API}/api/provider/bookings/:id/cancel`, async ({ params, request }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    const { reason } = (await request.json()) as { reason?: string }
    if (!reason?.trim()) {
      return problem(400, 'validation-failed', {
        errors: [{ field: 'reason', message: 'must not be blank' }],
      })
    }
    Object.assign(booking, {
      status: 'CANCELLED',
      cancellation: { at: new Date().toISOString(), byRole: 'PROVIDER', reason, late: false },
      payment: { ...booking.payment, status: 'REFUNDED', refundedAmount: booking.payment!.amount },
    })
    booking.history!.push(event('CANCELLED', 'CONFIRMED', 'CANCELLED', 'PROVIDER'))
    return HttpResponse.json(booking)
  }),

  // --- admin side ---

  http.get(`${API}/api/admin/bookings`, ({ request }) => {
    const query = new URL(request.url).searchParams
    const status = query.get('status')
    const items = bookings
      .filter((b) => !status || b.status === status)
      .sort((a, b) => a.start!.localeCompare(b.start!))
      .map((b) => ({ ...b, history: undefined }))
    return HttpResponse.json({
      items,
      page: 0,
      size: 10,
      totalItems: items.length,
      totalPages: 1,
      hasNext: false,
    })
  }),

  http.post(`${API}/api/admin/bookings/:id/cancel`, async ({ params, request }) => {
    const booking = find(params.id)
    if (!booking) return problem(404, 'booking-not-found')
    if (booking.status !== 'CONFIRMED' && booking.status !== 'IN_PROGRESS')
      return problem(409, 'invalid-booking-transition')
    const { reason } = (await request.json()) as { reason?: string }
    if (!reason?.trim()) {
      return problem(400, 'validation-failed', {
        errors: [{ field: 'reason', message: 'must not be blank' }],
      })
    }
    const from = booking.status
    Object.assign(booking, {
      status: 'CANCELLED',
      cancellation: { at: new Date().toISOString(), byRole: 'ADMIN', reason, late: false },
      payment: { ...booking.payment, status: 'REFUNDED', refundedAmount: booking.payment!.amount },
    })
    booking.history!.push(event('CANCELLED', from, 'CANCELLED', 'ADMIN', reason))
    return HttpResponse.json(booking)
  }),

  http.get(`${API}/api/provider/earnings`, () => HttpResponse.json(earnings)),

  http.get(`${API}/api/providers/:id/reviews`, ({ params }) => {
    const reviewed = bookings.filter((b) => b.reviewed && b.provider?.id === params.id)
    const items = reviewed.map((b) => ({
      bookingId: b.id,
      ...b.reviewed,
      customerFirstName: 'Asha',
      serviceName: b.service?.name,
      createdAt: '2026-11-20T12:00:00Z',
    }))
    const average = items.length
      ? items.reduce((sum, r) => sum + r.rating!, 0) / items.length
      : undefined
    return HttpResponse.json({
      providerId: params.id,
      providerName: 'Ravi Kumar',
      averageRating: average !== undefined ? Math.round(average * 10) / 10 : undefined,
      reviewCount: items.length,
      reviews: {
        items,
        page: 0,
        size: 10,
        totalItems: items.length,
        totalPages: 1,
        hasNext: false,
      },
    })
  }),
]
