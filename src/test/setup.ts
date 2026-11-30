import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { createElement } from 'react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'

import { resetAccount } from './fixtures/account'
import { adminApi } from './fixtures/admin'
import { bookingApi } from './fixtures/booking'
import { notificationsApi } from './fixtures/notifications'
import { resetBookings } from './fixtures/bookings'
import { providerApi } from './fixtures/provider'
import { server } from './server'

// Any request without a handler fails the test, so nothing reaches a real server.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))

afterEach(() => {
  cleanup()
  server.resetHandlers()
  resetAccount()
  bookingApi.reset()
  resetBookings()
  providerApi.reset()
  adminApi.reset()
  notificationsApi.reset()
  localStorage.clear()
})

afterAll(() => server.close())

// Leaflet needs a real layout engine, so tests use a stand-in map: a button that pins
// Shoreditch, plus the current value and any error as text.
vi.mock('../map/LocationPicker', () => ({
  LocationPicker: ({
    value,
    onChange,
    error,
  }: {
    value: { latitude: number; longitude: number } | null
    onChange: (point: { latitude: number; longitude: number }) => void
    error?: string | null
  }) =>
    createElement(
      'div',
      null,
      createElement(
        'button',
        { type: 'button', onClick: () => onChange({ latitude: 51.5202, longitude: -0.0716 }) },
        'Pin Shoreditch',
      ),
      createElement(
        'span',
        null,
        value ? `Pinned ${value.latitude}, ${value.longitude}` : 'No pin',
      ),
      error ? createElement('span', null, error) : null,
    ),
}))

// jsdom lacks these browser APIs, which Mantine components use.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverStub

window.HTMLElement.prototype.scrollIntoView = () => {}

// Mantine's auto-growing textarea listens for web fonts loading.
Object.defineProperty(document, 'fonts', {
  configurable: true,
  value: {
    addEventListener: () => {},
    removeEventListener: () => {},
    ready: Promise.resolve(),
  },
})
