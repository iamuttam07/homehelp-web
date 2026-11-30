import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderApp, userWithRole } from '../test/render'

// A page that crashes while rendering.
vi.mock('../provider/EarningsPage', () => ({
  EarningsPage: () => {
    throw new Error('Cannot read properties of undefined')
  },
}))

describe('page titles', () => {
  it.each([
    ['/', 'HomeHelp · home services'],
    ['/services', 'Services · HomeHelp'],
    ['/services/leak-repair', 'Leak repair · HomeHelp'],
    ['/login', 'Log in · HomeHelp'],
    ['/nowhere', 'Page not found · HomeHelp'],
  ])('names the tab for %s', async (route, title) => {
    renderApp({ route })

    await waitFor(() => expect(document.title).toBe(title))
  })
})

describe('a page that crashes', () => {
  it('shows an error with the header still working, and clears on navigation', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const user = userEvent.setup()
    renderApp({ route: '/provider/earnings', user: userWithRole('PROVIDER') })

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(within(alert).getByText('Cannot read properties of undefined')).toBeInTheDocument()
    expect(within(alert).getByRole('button', { name: 'Reload the page' })).toBeInTheDocument()

    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    await user.click(nav.getByRole('link', { name: 'Reviews' }))
    expect(await screen.findByRole('heading', { name: 'Reviews' })).toBeInTheDocument()
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument()
    quiet.mockRestore()
  })
})
