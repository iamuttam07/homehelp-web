import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'

import { services } from '../test/fixtures/catalog'
import { renderApp, userWithRole } from '../test/render'
import { API, server } from '../test/server'

const location = () => screen.getByTestId('location').textContent

async function serviceNames() {
  const cards = await screen.findAllByRole('link', { name: /./ })
  const names = services.map((s) => s.name!)
  return cards
    .map((c) => c.getAttribute('aria-label'))
    .filter((n): n is string => !!n && names.includes(n))
}

describe('home page', () => {
  it('shows the categories with their service counts', async () => {
    renderApp()

    const plumbing = await screen.findByRole('link', { name: 'Plumbing' })
    expect(plumbing).toHaveAttribute('href', '/services?category=plumbing')
    expect(within(plumbing).getByText('2 services')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Salon at home' })).toHaveTextContent('1 service')
  })
})

describe('services list', () => {
  it('lists every service by name, with price and duration', async () => {
    renderApp({ route: '/services' })

    expect(await screen.findByText('5 services')).toBeInTheDocument()
    expect(await serviceNames()).toEqual([
      'Boiler service',
      'Deep clean',
      'Leak repair',
      "Men's haircut",
      'Standard home clean',
    ])
    const leak = screen.getByRole('link', { name: 'Leak repair' })
    expect(leak).toHaveAttribute('href', '/services/leak-repair')
    expect(within(leak).getByText('from £75.00')).toBeInTheDocument()
    expect(within(leak).getByText('1 hr')).toBeInTheDocument()
  })

  it('filters by category and keeps the filter in the address', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/services' })
    await screen.findByText('5 services')

    await user.click(screen.getByRole('radio', { name: 'Plumbing' }))

    expect(await screen.findByText('2 services')).toBeInTheDocument()
    expect(location()).toBe('/services?category=plumbing')
    expect(await serviceNames()).toEqual(['Boiler service', 'Leak repair'])
  })

  it('reads filters and sorting from the address', async () => {
    renderApp({ route: '/services?category=plumbing&sort=price_desc' })

    await screen.findByText('2 services')
    expect(await serviceNames()).toEqual(['Boiler service', 'Leak repair'])
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue('Price: high to low')
  })

  it('searches once typing pauses', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/services' })
    await screen.findByText('5 services')

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'leak')

    await waitFor(() => expect(location()).toBe('/services?q=leak'))
    expect(await screen.findByText('1 service')).toBeInTheDocument()
    expect(await serviceNames()).toEqual(['Leak repair'])
  })

  it('stops a price range where the max is below the min', async () => {
    renderApp({ route: '/services?minPrice=100&maxPrice=50' })

    expect(await screen.findByText('Max must be at least the min')).toBeInTheDocument()
    expect(screen.queryByText(/services?$/)).not.toBeInTheDocument()
  })

  it('offers to clear filters when nothing matches', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/services?q=time-travel' })

    expect(await screen.findByText('No services match.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    expect(await screen.findByText('5 services')).toBeInTheDocument()
    expect(location()).toBe('/services')
  })

  it('pages through results', async () => {
    const requestedPages: string[] = []
    server.use(
      http.get(`${API}/api/catalog/services`, ({ request }) => {
        const page = Number(new URL(request.url).searchParams.get('page'))
        requestedPages.push(String(page))
        return HttpResponse.json({
          items: [services[page]],
          page,
          size: 12,
          totalItems: 30,
          totalPages: 3,
          hasNext: page < 2,
        })
      }),
    )
    const user = userEvent.setup()
    renderApp({ route: '/services' })
    await screen.findByText('30 services')

    await user.click(
      within(screen.getByRole('navigation', { name: 'Pages' })).getByRole('button', { name: '2' }),
    )

    await waitFor(() => expect(location()).toBe('/services?page=2'))
    expect(requestedPages).toContain('1') // the API counts pages from 0
    expect(await screen.findByRole('link', { name: 'Deep clean' })).toBeInTheDocument()
  })

  it('lets the user retry when the server is unreachable', async () => {
    let fail = true
    server.use(
      http.get(`${API}/api/catalog/services`, () =>
        fail
          ? HttpResponse.error()
          : HttpResponse.json({
              items: [services[2]],
              page: 0,
              size: 12,
              totalItems: 1,
              totalPages: 1,
              hasNext: false,
            }),
      ),
    )
    const user = userEvent.setup()
    renderApp({ route: '/services' })

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the HomeHelp server")
    fail = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('link', { name: 'Leak repair' })).toBeInTheDocument()
  })
})

describe('service detail', () => {
  it('shows the service with a button to book it', async () => {
    renderApp({ route: '/services/leak-repair', user: userWithRole('CUSTOMER') })

    expect(await screen.findByRole('heading', { name: 'Leak repair' })).toBeInTheDocument()
    expect(screen.getByText('£75.00')).toBeInTheDocument()
    expect(screen.getByText('Find and fix a leak under a sink.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Book this service' })).toHaveAttribute(
      'href',
      '/book/leak-repair',
    )
  })

  it('sends visitors to log in before booking, then on to booking', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/services/leak-repair' })

    await user.click(await screen.findByRole('link', { name: 'Book this service' }))

    expect(location()).toBe('/login?next=%2Fbook%2Fleak-repair')
  })

  it('tells providers and admins that only customers can book', async () => {
    renderApp({ route: '/services/leak-repair', user: userWithRole('PROVIDER') })

    expect(await screen.findByText('Only customer accounts can book services.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Book this service' })).not.toBeInTheDocument()
  })

  it('shows "not found" for an unknown service', async () => {
    renderApp({ route: '/services/time-travel' })

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
