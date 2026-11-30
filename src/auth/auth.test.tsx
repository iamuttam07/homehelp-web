import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'

import { tokenStore } from '../api/tokenStore'
import { mockLogin, problem } from '../test/apiMocks'
import { renderApp, userWithRole } from '../test/render'
import { API, server } from '../test/server'

const location = () => screen.getByTestId('location').textContent

async function fillLogin(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Log in' }))
}

describe('log in', () => {
  it('logs in and returns to the page the user was trying to open', async () => {
    const asha = userWithRole('CUSTOMER')
    mockLogin(asha)
    renderApp({ route: '/login?next=%2Fbookings' })

    await fillLogin(asha.email, 'correct-horse-1')

    await waitFor(() => expect(location()).toBe('/bookings'))
    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Account menu' })).toBeInTheDocument()
    expect(tokenStore.get()).toEqual({ accessToken: 'access-1', refreshToken: 'refresh-1' })
  })

  it.each([
    ['PROVIDER', '/provider/jobs'],
    ['ADMIN', '/admin/providers'],
    ['CUSTOMER', '/'],
  ] as const)(
    'sends a %s to their home page when there is no page to return to',
    async (role, home) => {
      const someone = userWithRole(role)
      mockLogin(someone)
      renderApp({ route: '/login' })

      await fillLogin(someone.email, 'correct-horse-1')

      await waitFor(() => expect(location()).toBe(home))
    },
  )

  it('ignores a return address outside the app', async () => {
    const asha = userWithRole('CUSTOMER')
    mockLogin(asha)
    renderApp({ route: '/login?next=%2F%2Fevil.example' })

    await fillLogin(asha.email, 'correct-horse-1')

    await waitFor(() => expect(location()).toBe('/'))
  })

  it('says when the email or password is wrong', async () => {
    mockLogin(userWithRole('CUSTOMER'))
    renderApp({ route: '/login' })

    await fillLogin('customer@example.com', 'not-the-password')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The email or password is incorrect.',
    )
    expect(location()).toBe('/login')
    expect(tokenStore.get()).toBeNull()
  })

  it('checks the fields before calling the API', async () => {
    renderApp({ route: '/login' })

    await userEvent.setup().click(screen.getByRole('button', { name: 'Log in' }))

    expect(screen.getByText('Enter your email')).toBeInTheDocument()
    expect(screen.getByText('Enter your password')).toBeInTheDocument()
  })

  it('explains when the server cannot be reached', async () => {
    server.use(http.post(`${API}/api/auth/login`, () => HttpResponse.error()))
    renderApp({ route: '/login' })

    await fillLogin('customer@example.com', 'correct-horse-1')

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the HomeHelp server")
  })

  it('sends logged-in users away from the login page', () => {
    renderApp({ route: '/login', user: userWithRole('PROVIDER') })

    expect(location()).toBe('/provider/jobs')
  })
})

describe('sign up', () => {
  async function fillSignUp(values: {
    name: string
    email: string
    password: string
    phone?: string
  }) {
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Full name'), values.name)
    await user.type(screen.getByLabelText('Email'), values.email)
    await user.type(screen.getByLabelText('Password'), values.password)
    if (values.phone) await user.type(screen.getByLabelText('Phone (optional)'), values.phone)
    return user
  }

  it('creates a customer account, logs in, and continues where the customer was going', async () => {
    const asha = { ...userWithRole('CUSTOMER'), email: 'new@example.com' }
    mockLogin(asha)
    const register = vi.fn()
    server.use(
      http.post(`${API}/api/auth/register`, async ({ request }) => {
        register(await request.json())
        return HttpResponse.json(asha, { status: 201 })
      }),
    )
    renderApp({ route: '/register?next=%2Fbook%2Fleak-repair' })

    const user = await fillSignUp({
      name: '  Asha Patel ',
      email: 'new@example.com',
      password: 'correct-horse-1',
    })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(location()).toBe('/book/leak-repair'))
    expect(register).toHaveBeenCalledExactlyOnceWith({
      role: 'CUSTOMER',
      fullName: 'Asha Patel',
      email: 'new@example.com',
      password: 'correct-horse-1',
    })
  })

  it('sends new providers to onboarding', async () => {
    const ravi = { ...userWithRole('PROVIDER'), email: 'ravi@example.com' }
    mockLogin(ravi)
    server.use(
      http.post(`${API}/api/auth/register`, () => HttpResponse.json(ravi, { status: 201 })),
    )
    renderApp({ route: '/register?role=PROVIDER' })

    const user = await fillSignUp({
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      password: 'correct-horse-1',
    })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await waitFor(() => expect(location()).toBe('/provider/onboarding'))
  })

  it('points out an email that already has an account', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () => problem(409, 'email-already-registered')),
    )
    renderApp({ route: '/register' })

    const user = await fillSignUp({
      name: 'Asha',
      email: 'taken@example.com',
      password: 'correct-horse-1',
    })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText(/An account with this email already exists/)).toBeInTheDocument()
  })

  it('shows the server’s field errors next to the fields', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () =>
        problem(400, 'validation-failed', {
          errors: [{ field: 'fullName', message: 'must not be blank' }],
        }),
      ),
    )
    renderApp({ route: '/register' })

    const user = await fillSignUp({
      name: 'A',
      email: 'a@example.com',
      password: 'correct-horse-1',
    })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByText('must not be blank')).toBeInTheDocument()
  })

  it('checks password length and phone format before calling the API', async () => {
    renderApp({ route: '/register' })

    const user = await fillSignUp({
      name: 'Asha',
      email: 'a@example.com',
      password: 'short',
      phone: '07700 900123',
    })
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Use at least 8 characters')).toBeInTheDocument()
    expect(screen.getByText(/Use international format/)).toBeInTheDocument()
  })
})

describe('staying logged in', () => {
  it('restores the user from saved tokens on start-up', async () => {
    tokenStore.set({ accessToken: 'access-1', refreshToken: 'refresh-1' })
    mockLogin(userWithRole('CUSTOMER'))
    renderApp({ route: '/bookings', restore: true })

    // While checking, protected pages wait instead of bouncing to the login page.
    expect(screen.getByLabelText('Loading')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
    expect(location()).toBe('/bookings')
  })

  it('treats expired saved tokens as logged out', async () => {
    tokenStore.set({ accessToken: 'stale', refreshToken: 'revoked' })
    server.use(
      http.get(`${API}/api/users/me`, () => problem(401, 'invalid-token')),
      http.post(`${API}/api/auth/refresh`, () => problem(401, 'invalid-refresh-token')),
    )
    renderApp({ route: '/bookings', restore: true })

    await waitFor(() => expect(location()).toBe('/login?next=%2Fbookings'))
    expect(tokenStore.get()).toBeNull()
  })
})

describe('log out', () => {
  it('revokes the refresh token on the server and forgets the tokens', async () => {
    tokenStore.set({ accessToken: 'access-1', refreshToken: 'refresh-1' })
    const revoked = vi.fn()
    server.use(
      http.post(`${API}/api/auth/logout`, async ({ request }) => {
        revoked(await request.json())
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderApp({ route: '/bookings', user: userWithRole('CUSTOMER') })
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Log out' }))

    await waitFor(() => expect(revoked).toHaveBeenCalledWith({ refreshToken: 'refresh-1' }))
    expect(tokenStore.get()).toBeNull()
    expect(location()).toBe('/')
    expect(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Log in' }),
    ).toBeInTheDocument()
  })
})
