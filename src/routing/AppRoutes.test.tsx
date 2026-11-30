import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { Role } from '../session/types'
import { renderApp, userWithRole } from '../test/render'

function mainNavLinks() {
  return within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .map((link) => link.textContent)
}

describe('navigation by role', () => {
  it('shows public links and log in / sign up to visitors', () => {
    renderApp()

    expect(mainNavLinks()).toEqual(['Services'])
    const header = within(screen.getByRole('banner'))
    expect(header.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(header.getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register')
    expect(header.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument()
  })

  it.each<[Role, string[]]>([
    ['CUSTOMER', ['Services', 'My bookings']],
    ['PROVIDER', ['Jobs', 'Onboarding', 'Earnings', 'Reviews']],
    ['ADMIN', ['Provider approvals', 'Bookings']],
  ])('shows %s their own links, notifications, and an account menu', (role, links) => {
    renderApp({ user: userWithRole(role) })

    expect(mainNavLinks()).toEqual(links)
    const header = within(screen.getByRole('banner'))
    expect(header.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/notifications',
    )
    expect(header.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
    expect(header.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
  })

  it('marks the current page in the menu', () => {
    renderApp({ route: '/bookings', user: userWithRole('CUSTOMER') })

    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    expect(nav.getByRole('link', { name: 'My bookings' })).toHaveAttribute('aria-current', 'page')
    expect(nav.getByRole('link', { name: 'Services' })).not.toHaveAttribute('aria-current')
  })

  it('logs out from the account menu', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/bookings', user: userWithRole('CUSTOMER') })

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(await screen.findByText('Asha Patel · Customer')).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }))

    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/) // home, not the login page
    expect(mainNavLinks()).toEqual(['Services'])
  })
})

describe('access rules', () => {
  it('sends visitors to log in, remembering where they were going', () => {
    renderApp({ route: '/bookings?status=CONFIRMED' })

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(
      '/login?next=%2Fbookings%3Fstatus%3DCONFIRMED',
    )
  })

  it.each<[Role, string]>([
    ['PROVIDER', '/bookings'],
    ['PROVIDER', '/book/leak-repair'],
    ['CUSTOMER', '/provider/jobs'],
    ['CUSTOMER', '/admin/providers'],
    ['ADMIN', '/provider/earnings'],
  ])('shows "No access" when a %s opens %s', (role, route) => {
    renderApp({ route, user: userWithRole(role) })

    expect(screen.getByRole('heading', { name: 'No access' })).toBeInTheDocument()
  })

  it.each<[Role | null, string, string]>([
    [null, '/', 'Home services, booked in minutes'],
    [null, '/services', 'Services'],
    [null, '/services/leak-repair', 'Leak repair'],
    [null, '/register', 'Sign up'],
    ['CUSTOMER', '/book/leak-repair', 'Book Leak repair'],
    ['CUSTOMER', '/bookings', 'My bookings'],
    ['CUSTOMER', '/account', 'Account'],
    ['CUSTOMER', '/bookings/123', 'Page not found'],
    ['PROVIDER', '/provider/onboarding', 'Onboarding'],
    ['PROVIDER', '/provider/jobs', 'Jobs'],
    ['PROVIDER', '/bookings/123', 'Page not found'],
    ['ADMIN', '/admin/providers', 'Provider approvals'],
    ['ADMIN', '/admin/providers/123', 'Page not found'],
    ['ADMIN', '/admin/bookings', 'Bookings'],
    ['ADMIN', '/notifications', 'Notifications'],
  ])('lets %s open %s', async (role, route, heading) => {
    renderApp({ route, user: role ? userWithRole(role) : null })

    expect(
      await screen.findByRole('heading', {
        level: heading.startsWith('Home') ? 1 : 2,
        name: heading,
      }),
    ).toBeInTheDocument()
  })

  it('shows a not-found page for unknown addresses', () => {
    renderApp({ route: '/nowhere' })

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/')
  })
})
