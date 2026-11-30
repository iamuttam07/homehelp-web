import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router'

import { App } from '../App'
import { SessionProvider } from '../session/SessionProvider'
import type { CurrentUser, Role } from '../session/types'
import { theme } from '../theme'

/** A fresh query client per test, without retries, so failures show up straight away. */
function testQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
}

function Providers({ children }: { children: ReactNode }) {
  return (
    <MantineProvider theme={theme} env="test">
      <QueryClientProvider client={testQueryClient()}>{children}</QueryClientProvider>
    </MantineProvider>
  )
}

/** Renders a component inside the same providers the app uses. */
export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return render(ui, { wrapper: Providers, ...options })
}

/** Shows the current path and query, so tests can check redirects. */
function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

/** A user of the given role, for rendering the app logged in. */
export function userWithRole(role: Role): CurrentUser {
  return {
    id: '00000000-0000-0000-0000-000000000001',
    email: `${role.toLowerCase()}@example.com`,
    fullName: 'Asha Patel',
    role,
  }
}

/**
 * Renders the whole app at {@code route}, as a visitor or as {@code user}. With
 * {@code restore}, the app starts like a real page load instead: it loads the user from
 * saved tokens.
 */
export function renderApp({
  route = '/',
  user = null,
  restore = false,
}: { route?: string; user?: CurrentUser | null; restore?: boolean } = {}) {
  return render(
    <MantineProvider theme={theme} env="test">
      <QueryClientProvider client={testQueryClient()}>
        <MemoryRouter initialEntries={[route]}>
          <SessionProvider initialUser={restore ? undefined : user}>
            <App />
            <LocationProbe />
          </SessionProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>,
  )
}
