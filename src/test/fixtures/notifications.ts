import { http, HttpResponse } from 'msw'

import type { Notification } from '../../notifications/queries'
import { problem } from '../problem'

const API = 'http://localhost:8080'

let notifications: Notification[] = []

/** Controls for the fake notifications API; empty after every test. */
export const notificationsApi = {
  reset: () => {
    notifications = []
  },
  /** Adds a notification; the newest is added last and listed first. */
  add: (overrides: Partial<Notification> = {}): Notification => {
    const n: Notification = {
      id: `n${notifications.length + 1}`,
      type: 'BOOKING_CREATED',
      title: 'Booking confirmed',
      body: 'Leak repair on Tuesday at 10:00.',
      bookingId: 'bk1',
      read: false,
      createdAt: new Date(Date.UTC(2026, 10, 20, 9, notifications.length)).toISOString(),
      ...overrides,
    }
    notifications.push(n)
    return n
  },
  get all() {
    return notifications
  },
}

const unread = () => notifications.filter((n) => !n.read)

export const notificationsHandlers = [
  http.get(`${API}/api/notifications/unread-count`, () =>
    HttpResponse.json({ count: unread().length }),
  ),

  http.get(`${API}/api/notifications`, ({ request }) => {
    const unreadOnly = new URL(request.url).searchParams.get('unreadOnly') === 'true'
    const items = (unreadOnly ? unread() : notifications).slice().reverse()
    return HttpResponse.json({
      items,
      page: 0,
      size: 20,
      totalItems: items.length,
      totalPages: 1,
      hasNext: false,
    })
  }),

  http.post(`${API}/api/notifications/read-all`, () => {
    const updated = unread().length
    for (const n of notifications) n.read = true
    return HttpResponse.json({ updated })
  }),

  http.post(`${API}/api/notifications/:id/read`, ({ params }) => {
    const n = notifications.find((x) => x.id === params.id)
    if (!n) return problem(404, 'not-found')
    n.read = true
    return new HttpResponse(null, { status: 204 })
  }),
]
