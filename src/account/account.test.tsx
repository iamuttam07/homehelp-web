import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'

import { problem } from '../test/apiMocks'
import { seedAddresses } from '../test/fixtures/account'
import { renderApp, userWithRole } from '../test/render'
import { API, server } from '../test/server'

const asha = userWithRole('CUSTOMER')

function shoreditch(label: string, line1 = '12 Brick Lane') {
  return {
    label,
    line1,
    city: 'London',
    postcode: 'E1 6AN',
    countryCode: 'GB',
    latitude: 51.52,
    longitude: -0.07,
  }
}

describe('profile', () => {
  it('shows the email and account type, and saves name and phone', async () => {
    const saved = vi.fn()
    server.use(
      http.put(`${API}/api/users/me`, async ({ request }) => {
        const body = await request.json()
        saved(body)
        return HttpResponse.json({ ...asha, ...(body as object) })
      }),
    )
    const user = userEvent.setup()
    renderApp({ route: '/account', user: asha })

    expect(await screen.findByText(asha.email)).toBeInTheDocument()
    expect(screen.getByText('Customer')).toBeInTheDocument()
    const name = screen.getByLabelText('Full name')
    await user.clear(name)
    await user.type(name, '  Asha P. Patel ')
    await user.type(screen.getByLabelText('Phone (optional)'), '+447700900123')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(await screen.findByText('Profile saved.')).toBeInTheDocument()
    expect(saved).toHaveBeenCalledWith({ fullName: 'Asha P. Patel', phone: '+447700900123' })
    // The header's account menu uses the new name.
    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    expect(await screen.findByText('Asha P. Patel · Customer')).toBeInTheDocument()
  })

  it('checks the phone format before saving', async () => {
    const user = userEvent.setup()
    renderApp({ route: '/account', user: asha })

    await user.type(await screen.findByLabelText('Phone (optional)'), '07700 900123')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(screen.getByText(/Use international format/)).toBeInTheDocument()
  })
})

describe('addresses', () => {
  async function openAddForm() {
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Add address' }))
    return { user, dialog: within(await screen.findByRole('dialog', { name: 'Add address' })) }
  }

  it('adds the first address as the default', async () => {
    const posted = vi.fn()
    server.use(
      // Record the body, then fall through to the default fake handler.
      http.post(`${API}/api/users/me/addresses`, async ({ request }) => {
        posted(await request.clone().json())
      }),
    )
    renderApp({ route: '/account', user: asha })
    expect(await screen.findByText(/No addresses yet/)).toBeInTheDocument()

    const { user, dialog } = await openAddForm()
    await user.type(dialog.getByLabelText('Label (optional)'), 'Home')
    await user.type(dialog.getByLabelText('Address line 1'), ' 12 Brick Lane ')
    await user.type(dialog.getByLabelText('City'), 'London')
    await user.type(dialog.getByLabelText('Postcode'), 'E1 6AN')
    await user.clear(dialog.getByLabelText('Country code'))
    await user.type(dialog.getByLabelText('Country code'), 'gb')
    await user.click(dialog.getByRole('button', { name: 'Pin Shoreditch' }))
    await user.click(dialog.getByRole('button', { name: 'Save address' }))

    const card = await screen.findByLabelText('Home')
    expect(within(card).getByText('Default')).toBeInTheDocument()
    expect(within(card).getByText('12 Brick Lane, London, E1 6AN')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(posted).toHaveBeenCalledWith({
      label: 'Home',
      line1: '12 Brick Lane',
      city: 'London',
      postcode: 'E1 6AN',
      countryCode: 'GB',
      latitude: 51.5202,
      longitude: -0.0716,
    })
  })

  it('requires the fields and a pin on the map', async () => {
    renderApp({ route: '/account', user: asha })
    const { user, dialog } = await openAddForm()

    await user.click(dialog.getByRole('button', { name: 'Save address' }))

    expect(dialog.getByText('Enter the address line 1')).toBeInTheDocument()
    expect(dialog.getByText('Enter the city')).toBeInTheDocument()
    expect(dialog.getByText('Pick the location on the map')).toBeInTheDocument()
  })

  it('switches the default address', async () => {
    seedAddresses([shoreditch('Home'), shoreditch('Work', '1 Canada Square')])
    const user = userEvent.setup()
    renderApp({ route: '/account', user: asha })

    const work = await screen.findByLabelText('Work')
    expect(within(work).queryByText('Default')).not.toBeInTheDocument()
    await user.click(within(work).getByRole('button', { name: 'Make default' }))

    await waitFor(() =>
      expect(within(screen.getByLabelText('Work')).getByText('Default')).toBeInTheDocument(),
    )
    expect(within(screen.getByLabelText('Home')).queryByText('Default')).not.toBeInTheDocument()
  })

  it('edits an address with its current values filled in', async () => {
    seedAddresses([shoreditch('Home')])
    const user = userEvent.setup()
    renderApp({ route: '/account', user: asha })

    await user.click(
      within(await screen.findByLabelText('Home')).getByRole('button', { name: 'Edit' }),
    )
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit address' }))
    expect(dialog.getByLabelText('Address line 1')).toHaveValue('12 Brick Lane')
    expect(dialog.getByText('Pinned 51.52, -0.07')).toBeInTheDocument()
    await user.clear(dialog.getByLabelText('Label (optional)'))
    await user.type(dialog.getByLabelText('Label (optional)'), 'Flat')
    await user.click(dialog.getByRole('button', { name: 'Save address' }))

    expect(await screen.findByLabelText('Flat')).toBeInTheDocument()
    expect(screen.queryByLabelText('Home')).not.toBeInTheDocument()
  })

  it('deletes after confirming, and the next address becomes the default', async () => {
    seedAddresses([shoreditch('Home'), shoreditch('Work', '1 Canada Square')])
    const user = userEvent.setup()
    renderApp({ route: '/account', user: asha })

    await user.click(
      within(await screen.findByLabelText('Home')).getByRole('button', { name: 'Delete' }),
    )
    const dialog = within(await screen.findByRole('dialog', { name: 'Delete address?' }))
    expect(dialog.getByText(/oldest other address becomes the default/)).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByLabelText('Home')).not.toBeInTheDocument())
    expect(within(screen.getByLabelText('Work')).getByText('Default')).toBeInTheDocument()
  })

  it('stops adding at ten addresses', async () => {
    seedAddresses(Array.from({ length: 10 }, (_, i) => shoreditch(`Place ${i + 1}`)))
    renderApp({ route: '/account', user: asha })

    expect(await screen.findByLabelText('Place 10')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add address' })).toBeDisabled()
    expect(screen.getByText(/maximum of 10 addresses/)).toBeInTheDocument()
  })

  it('puts server field errors on the form', async () => {
    server.use(
      http.post(`${API}/api/users/me/addresses`, () =>
        problem(400, 'validation-failed', {
          errors: [
            { field: 'postcode', message: 'size must be between 0 and 20' },
            { field: 'latitude', message: 'must be less than or equal to 90' },
          ],
        }),
      ),
    )
    renderApp({ route: '/account', user: asha })
    const { user, dialog } = await openAddForm()
    await user.type(dialog.getByLabelText('Address line 1'), '1 High St')
    await user.type(dialog.getByLabelText('City'), 'London')
    await user.type(dialog.getByLabelText('Postcode'), 'E1')
    await user.click(dialog.getByRole('button', { name: 'Pin Shoreditch' }))
    await user.click(dialog.getByRole('button', { name: 'Save address' }))

    expect(await dialog.findByText('size must be between 0 and 20')).toBeInTheDocument()
    expect(dialog.getByText('must be less than or equal to 90')).toBeInTheDocument()
  })
})
