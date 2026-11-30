import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { providerApi } from '../test/fixtures/provider'
import { renderApp, userWithRole } from '../test/render'

const ravi = userWithRole('PROVIDER')

function section(name: string) {
  return within(screen.getByRole('region', { name }))
}

async function openOnboarding() {
  const user = userEvent.setup()
  renderApp({ route: '/provider/onboarding', user: ravi })
  await screen.findByRole('heading', { name: 'Onboarding' })
  return user
}

async function choose(
  user: ReturnType<typeof userEvent.setup>,
  input: HTMLElement,
  option: string,
) {
  await user.click(input)
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('provider onboarding', () => {
  it('walks a new provider through the checklist to submitting', async () => {
    const user = await openOnboarding()
    const status = section('Status')
    expect(status.getByText('Setting up')).toBeInTheDocument()
    expect(status.getByLabelText('Choose the services you offer: to do')).toBeInTheDocument()
    expect(status.getByRole('button', { name: 'Submit for review' })).toBeDisabled()

    // Services
    await user.click(
      await section('Services you offer').findByRole('checkbox', { name: /Leak repair/ }),
    )
    await user.click(
      section('Services you offer').getByRole('button', { name: 'Save services (1)' }),
    )
    expect(await status.findByLabelText('Choose the services you offer: done')).toBeInTheDocument()
    expect(providerApi.saved.skills).toEqual([['leak-repair']])

    // Area
    await user.click(section('Where you work').getByRole('button', { name: 'Pin Shoreditch' }))
    await user.click(section('Where you work').getByRole('button', { name: 'Save area' }))
    expect(await status.findByLabelText('Set where you work: done')).toBeInTheDocument()
    expect(providerApi.saved.area).toEqual([{ latitude: 51.5202, longitude: -0.0716, radiusKm: 5 }])

    // Hours
    await user.click(section('Weekly hours').getByRole('button', { name: 'Add hours on Monday' }))
    await user.click(section('Weekly hours').getByRole('button', { name: 'Save hours' }))
    expect(await status.findByLabelText('Add your weekly hours: done')).toBeInTheDocument()
    expect(providerApi.saved.availability).toEqual([
      {
        timeZone: 'Europe/London',
        windows: [{ dayOfWeek: 'MONDAY', start: '09:00', end: '17:00' }],
      },
    ])

    await user.click(status.getByRole('button', { name: 'Submit for review' }))
    expect(await status.findByText('Waiting for review')).toBeInTheDocument()
    expect(status.getByText(/An admin will review it soon/)).toBeInTheDocument()
    expect(status.queryByRole('button', { name: 'Submit for review' })).not.toBeInTheDocument()
  })

  it('shows why an admin sent the profile back, and allows resubmitting', async () => {
    providerApi.set({
      status: 'REJECTED',
      rejectionReason: 'Please add a short bio.',
      skills: ['leak-repair'],
      area: { latitude: 51.52, longitude: -0.07, radiusKm: 5 },
      availability: {
        timeZone: 'Europe/London',
        windows: [{ dayOfWeek: 'MONDAY', start: '09:00', end: '17:00' }],
      },
    })
    const user = await openOnboarding()

    expect(section('Status').getByText('Changes needed')).toBeInTheDocument()
    expect(section('Status').getByText(/Please add a short bio\./)).toBeInTheDocument()
    await user.type(section('About you').getByLabelText('Bio (optional)'), 'Gas Safe plumber.')
    await user.click(section('About you').getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(providerApi.saved.profile).toEqual([{ bio: 'Gas Safe plumber.' }]))

    await user.click(section('Status').getByRole('button', { name: 'Submit for review' }))
    expect(await section('Status').findByText('Waiting for review')).toBeInTheDocument()
  })

  it('tells approved providers they can be booked', async () => {
    providerApi.set({ status: 'APPROVED', skills: ['leak-repair'] })
    await openOnboarding()

    expect(section('Status').getByText('Approved')).toBeInTheDocument()
    expect(section('Status').getByText(/customers near you can now book/)).toBeInTheDocument()
    expect(
      section('Status').queryByRole('button', { name: 'Submit for review' }),
    ).not.toBeInTheDocument()
    expect(
      await section('Services you offer').findByRole('checkbox', { name: /Leak repair/ }),
    ).toBeChecked()
  })

  it('catches overlapping and back-to-front hours before saving', async () => {
    const user = await openOnboarding()
    const hours = section('Weekly hours')

    await user.click(hours.getByRole('button', { name: 'Add hours on Monday' }))
    await user.click(hours.getByRole('button', { name: 'Add hours on Monday' }))
    // The second range starts where the first ends: touching is fine.
    expect(hours.getAllByRole('combobox', { name: 'Monday start' })).toHaveLength(2)
    expect(hours.queryByRole('alert')).not.toBeInTheDocument()

    const starts = hours.getAllByRole('combobox', { name: 'Monday start' })
    await choose(user, starts[1], '12:00')
    expect(hours.getByRole('alert')).toHaveTextContent('Monday: 12:00-19:00 overlaps 09:00-17:00.')
    expect(hours.getByRole('button', { name: 'Save hours' })).toBeDisabled()

    await choose(user, starts[1], '20:00')
    expect(hours.getByRole('alert')).toHaveTextContent('Monday: 20:00-19:00 ends before it starts.')
  })

  it('allows at most four ranges a day', async () => {
    const user = await openOnboarding()
    const add = section('Weekly hours').getByRole('button', { name: 'Add hours on Tuesday' })

    for (let i = 0; i < 4; i++) await user.click(add)

    expect(add).toBeDisabled()
    expect(
      section('Weekly hours').getAllByRole('combobox', { name: 'Tuesday start' }),
    ).toHaveLength(4)
  })

  it('removes a range', async () => {
    providerApi.set({
      availability: {
        timeZone: 'Europe/London',
        windows: [{ dayOfWeek: 'FRIDAY', start: '08:00', end: '12:00' }],
      },
    })
    const user = await openOnboarding()

    await user.click(
      section('Weekly hours').getByRole('button', { name: 'Remove Friday 08:00-12:00' }),
    )

    expect(
      within(section('Weekly hours').getByRole('group', { name: 'Friday' })).getByText(
        'Not working',
      ),
    ).toBeInTheDocument()
  })

  it('changes the travel radius', async () => {
    providerApi.set({ area: { latitude: 51.52, longitude: -0.07, radiusKm: 5 } })
    const user = await openOnboarding()
    const area = section('Where you work')
    expect(area.getByText('Travel up to 5 km')).toBeInTheDocument()

    area.getByRole('slider').focus()
    for (let i = 0; i < 5; i++) await user.keyboard('{ArrowRight}')
    expect(area.getByText('Travel up to 10 km')).toBeInTheDocument()
    await user.click(area.getByRole('button', { name: 'Save area' }))

    await waitFor(() =>
      expect(providerApi.saved.area).toEqual([{ latitude: 51.52, longitude: -0.07, radiusKm: 10 }]),
    )
  })
})
