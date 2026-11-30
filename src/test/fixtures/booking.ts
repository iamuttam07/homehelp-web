import { http, HttpResponse } from 'msw'

import { problem } from '../problem'
import { services } from './catalog'

const API = 'http://localhost:8080'

/** The instant that reads {@code time} on {@code date} in London. */
export function londonInstant(date: string, time: string): string {
  const guess = new Date(`${date}T${time}:00Z`)
  const londonTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
  }).format(guess)
  const offsetMinutes =
    (Number(londonTime.slice(0, 2)) - Number(time.slice(0, 2))) * 60 +
    (Number(londonTime.slice(3)) - Number(time.slice(3)))
  return new Date(guess.getTime() - offsetMinutes * 60_000).toISOString().replace('.000', '')
}

const TIMES = ['09:00', '09:30', '10:00']

interface State {
  taken: Set<string>
  noSlotsOn: Set<string>
  holdMs: number
  bookingError: { status: number; code: string } | null
  released: string[]
  holds: Map<string, { start: string; addressId: string; service: string }>
  requests: { slots: URLSearchParams[]; holds: unknown[]; bookings: unknown[] }
}

function fresh(): State {
  return {
    taken: new Set(),
    noSlotsOn: new Set(),
    holdMs: 10 * 60_000,
    bookingError: null,
    released: [],
    holds: new Map(),
    requests: { slots: [], holds: [], bookings: [] },
  }
}

let state = fresh()

/** Controls and records for the fake booking API; reset after every test. */
export const bookingApi = {
  reset: () => {
    state = fresh()
  },
  /** Another customer takes this start time. */
  take: (start: string) => state.taken.add(start),
  noSlotsOn: (date: string) => state.noSlotsOn.add(date),
  holdFor: (ms: number) => {
    state.holdMs = ms
  },
  failBooking: (status: number, code: string) => {
    state.bookingError = { status, code }
  },
  get released() {
    return state.released
  },
  get requests() {
    return state.requests
  },
}

function serviceSummary(slug: string) {
  const s = services.find((x) => x.slug === slug) ?? services[2]
  return { slug: s.slug, name: s.name, durationMinutes: s.durationMinutes }
}

function plusMinutes(iso: string, minutes: number) {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString().replace('.000', '')
}

export const bookingHandlers = [
  http.get(`${API}/api/slots`, ({ request }) => {
    const query = new URL(request.url).searchParams
    state.requests.slots.push(query)
    const date = query.get('date')!
    const summary = serviceSummary(query.get('service')!)
    const slots = state.noSlotsOn.has(date)
      ? []
      : TIMES.map((t) => londonInstant(date, t))
          .filter((start) => !state.taken.has(start))
          .map((start) => ({
            start,
            end: plusMinutes(start, summary.durationMinutes!),
            availableProviders: 1,
          }))
    return HttpResponse.json({
      service: summary,
      date,
      timeZone: query.get('timeZone'),
      addressId: query.get('addressId'),
      slots,
    })
  }),

  http.post(`${API}/api/slot-holds`, async ({ request }) => {
    const body = (await request.json()) as { service: string; addressId: string; start: string }
    state.requests.holds.push(body)
    if (state.taken.has(body.start)) return problem(409, 'slot-unavailable')
    const holdId = `h${state.holds.size + 1}`
    state.holds.set(holdId, body)
    const summary = serviceSummary(body.service)
    return HttpResponse.json(
      {
        holdId,
        service: summary,
        addressId: body.addressId,
        start: body.start,
        end: plusMinutes(body.start, summary.durationMinutes!),
        expiresAt: new Date(Date.now() + state.holdMs).toISOString(),
      },
      { status: 201 },
    )
  }),

  http.delete(`${API}/api/slot-holds/:id`, ({ params }) => {
    state.released.push(String(params.id))
    state.holds.delete(String(params.id))
    return new HttpResponse(null, { status: 204 })
  }),

  http.post(`${API}/api/bookings`, async ({ request }) => {
    const body = (await request.json()) as { holdId: string; notes?: string }
    state.requests.bookings.push(body)
    if (state.bookingError) return problem(state.bookingError.status, state.bookingError.code)
    const hold = state.holds.get(body.holdId)
    if (!hold) return problem(404, 'slot-hold-not-found')
    const summary = serviceSummary(hold.service)
    const price = services.find((s) => s.slug === hold.service)?.basePrice ?? 75
    return HttpResponse.json(
      {
        id: 'b1',
        status: 'CONFIRMED',
        service: summary,
        price: { amount: price, currency: 'GBP' },
        start: hold.start,
        end: plusMinutes(hold.start, summary.durationMinutes!),
        address: { line1: '12 Brick Lane', city: 'London', postcode: 'E1 6AN', countryCode: 'GB' },
        provider: { id: 'p1', fullName: 'Ravi Kumar' },
        notes: body.notes,
        rescheduleCount: 0,
        payment: {
          status: 'PAID',
          amount: price,
          refundedAmount: 0,
          currency: 'GBP',
          reference: 'sim_abc123',
        },
      },
      { status: 201 },
    )
  }),
]
