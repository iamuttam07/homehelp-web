import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { API, server } from '../test/server'
import { ApiError } from './ApiError'
import { api, call } from './client'
import { tokenStore } from './tokenStore'

const PROBLEM = 'urn:homehelp:problem:'

function problem(status: number, type: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { type: PROBLEM + type, title: type, status, detail: `${type} detail`, ...extra },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  )
}

const ME = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'asha@example.com',
  fullName: 'Asha Patel',
  role: 'CUSTOMER',
}

/** /api/users/me that only accepts `validToken`; counts refresh calls that hand out `newToken`. */
function serverWithExpiringToken(validToken: string) {
  const seenAuth: (string | null)[] = []
  const refresh = vi.fn()
  server.use(
    http.get(`${API}/api/users/me`, ({ request }) => {
      const auth = request.headers.get('Authorization')
      seenAuth.push(auth)
      return auth === `Bearer ${validToken}` ? HttpResponse.json(ME) : problem(401, 'invalid-token')
    }),
    http.post(`${API}/api/auth/refresh`, async ({ request }) => {
      const body = (await request.json()) as { refreshToken: string }
      refresh(body.refreshToken)
      return HttpResponse.json({
        accessToken: validToken,
        tokenType: 'Bearer',
        expiresIn: 900,
        refreshToken: 'refresh-2',
        refreshExpiresIn: 1209600,
      })
    }),
  )
  return { seenAuth, refresh }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('auth header', () => {
  it('sends no token when logged out', async () => {
    let auth: string | null = 'unset'
    server.use(
      http.get(`${API}/api/catalog/categories`, ({ request }) => {
        auth = request.headers.get('Authorization')
        return HttpResponse.json([])
      }),
    )

    await call(api.GET('/api/catalog/categories'))

    expect(auth).toBeNull()
  })

  it('sends the access token when logged in', async () => {
    tokenStore.set({ accessToken: 'access-1', refreshToken: 'refresh-1' })
    const { seenAuth } = serverWithExpiringToken('access-1')

    const me = await call(api.GET('/api/users/me'))

    expect(me.email).toBe('asha@example.com')
    expect(seenAuth).toEqual(['Bearer access-1'])
  })
})

describe('refreshing an expired token', () => {
  it('refreshes once and retries the request with the new token', async () => {
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1' })
    const { seenAuth, refresh } = serverWithExpiringToken('access-2')

    const me = await call(api.GET('/api/users/me'))

    expect(me.fullName).toBe('Asha Patel')
    expect(seenAuth).toEqual(['Bearer expired', 'Bearer access-2'])
    expect(refresh).toHaveBeenCalledExactlyOnceWith('refresh-1')
    expect(tokenStore.get()).toEqual({ accessToken: 'access-2', refreshToken: 'refresh-2' })
  })

  it('re-sends the request body on the retry', async () => {
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1' })
    serverWithExpiringToken('access-2')
    const bodies: unknown[] = []
    server.use(
      http.put(`${API}/api/users/me`, async ({ request }) => {
        bodies.push(await request.json())
        return request.headers.get('Authorization') === 'Bearer access-2'
          ? HttpResponse.json({ ...ME, fullName: 'Asha P.' })
          : problem(401, 'invalid-token')
      }),
    )

    const me = await call(api.PUT('/api/users/me', { body: { fullName: 'Asha P.' } }))

    expect(me.fullName).toBe('Asha P.')
    expect(bodies).toEqual([{ fullName: 'Asha P.' }, { fullName: 'Asha P.' }])
  })

  it('shares one refresh between requests that fail at the same time', async () => {
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1' })
    const { refresh } = serverWithExpiringToken('access-2')

    const results = await Promise.all([
      call(api.GET('/api/users/me')),
      call(api.GET('/api/users/me')),
      call(api.GET('/api/users/me')),
    ])

    expect(results.map((me) => me.email)).toEqual(Array(3).fill('asha@example.com'))
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('uses tokens another tab just refreshed instead of refreshing again', async () => {
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1' })
    const { refresh, seenAuth } = serverWithExpiringToken('access-from-other-tab')
    // The other tab held the lock and stored new tokens while this tab waited.
    vi.stubGlobal('navigator', {
      ...navigator,
      locks: {
        request: async (_name: string, callback: () => Promise<boolean>) => {
          tokenStore.set({ accessToken: 'access-from-other-tab', refreshToken: 'refresh-9' })
          return callback()
        },
      },
    })

    await call(api.GET('/api/users/me'))

    expect(refresh).not.toHaveBeenCalled()
    expect(seenAuth.at(-1)).toBe('Bearer access-from-other-tab')
  })

  it('logs out when the refresh token is no longer valid', async () => {
    tokenStore.set({ accessToken: 'expired', refreshToken: 'revoked' })
    server.use(
      http.get(`${API}/api/users/me`, () => problem(401, 'invalid-token')),
      http.post(`${API}/api/auth/refresh`, () => problem(401, 'invalid-refresh-token')),
    )
    const listener = vi.fn()
    const unsubscribe = tokenStore.subscribe(listener)

    const error = await call(api.GET('/api/users/me')).catch((e: unknown) => e)

    unsubscribe()
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe('invalid-token')
    expect(tokenStore.get()).toBeNull()
    expect(listener).toHaveBeenCalledWith(null)
  })

  it('never refreshes for the auth endpoints themselves', async () => {
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1' })
    const refresh = vi.fn()
    server.use(
      http.post(`${API}/api/auth/login`, () => problem(401, 'invalid-credentials')),
      http.post(`${API}/api/auth/refresh`, () => {
        refresh()
        return problem(401, 'invalid-refresh-token')
      }),
    )

    const error = await call(
      api.POST('/api/auth/login', { body: { email: 'a@example.com', password: 'wrong-password' } }),
    ).catch((e: unknown) => e)

    expect((error as ApiError).code).toBe('invalid-credentials')
    expect(refresh).not.toHaveBeenCalled()
    expect(tokenStore.get()).not.toBeNull()
  })
})

describe('errors', () => {
  it('turns problem details into an ApiError with field errors', async () => {
    server.use(
      http.post(`${API}/api/auth/register`, () =>
        problem(400, 'validation-failed', {
          errors: [
            { field: 'email', message: 'must be a well-formed email address' },
            { field: 'password', message: 'size must be between 8 and 72' },
            { field: 'password', message: 'must not be blank' },
          ],
        }),
      ),
    )

    const error = (await call(
      api.POST('/api/auth/register', {
        body: { email: 'x', password: '', fullName: 'A', role: 'CUSTOMER' },
      }),
    ).catch((e: unknown) => e)) as ApiError

    expect(error.status).toBe(400)
    expect(error.code).toBe('validation-failed')
    expect(error.message).toBe('validation-failed detail')
    expect(error.fieldErrors).toEqual({
      email: 'must be a well-formed email address',
      password: 'size must be between 8 and 72; must not be blank',
    })
  })

  it('keeps extra problem fields', async () => {
    server.use(
      http.post(`${API}/api/slot-holds`, () =>
        problem(409, 'address-limit-reached', { limit: 10 }),
      ),
    )

    const error = (await call(
      api.POST('/api/slot-holds', {
        body: { service: 'leak-repair', addressId: 'x', start: '2026-11-30T09:00:00Z' },
      }),
    ).catch((e: unknown) => e)) as ApiError

    expect(error.code).toBe('address-limit-reached')
    expect(error.problem.limit).toBe(10)
  })

  it('handles error bodies that are not problem details', async () => {
    server.use(
      http.get(
        `${API}/api/catalog/categories`,
        () => new HttpResponse('Bad gateway', { status: 502 }),
      ),
    )

    const error = (await call(api.GET('/api/catalog/categories')).catch(
      (e: unknown) => e,
    )) as ApiError

    expect(error.status).toBe(502)
    expect(error.code).toBe('http-502')
  })

  it('reports when the server cannot be reached', async () => {
    server.use(http.get(`${API}/api/catalog/categories`, () => HttpResponse.error()))

    const error = (await call(api.GET('/api/catalog/categories')).catch(
      (e: unknown) => e,
    )) as ApiError

    expect(error.isNetworkError).toBe(true)
    expect(error.message).toMatch(/Can't reach the HomeHelp server/)
  })
})
