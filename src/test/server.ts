import { setupServer } from 'msw/node'

import { accountHandlers } from './fixtures/account'
import { adminHandlers } from './fixtures/admin'
import { bookingHandlers } from './fixtures/booking'
import { bookingsHandlers } from './fixtures/bookings'
import { catalogHandlers } from './fixtures/catalog'
import { notificationsHandlers } from './fixtures/notifications'
import { providerHandlers } from './fixtures/provider'

/**
 * A fake API for tests. The catalog, account, and booking endpoints are always there (see
 * fixtures/); add other handlers per test with `server.use(...)`.
 */
export const server = setupServer(
  ...catalogHandlers,
  ...accountHandlers,
  ...bookingHandlers,
  ...bookingsHandlers,
  ...providerHandlers,
  ...adminHandlers,
  ...notificationsHandlers,
)

export const API = 'http://localhost:8080'
