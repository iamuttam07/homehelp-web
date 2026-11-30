import createClient from 'openapi-fetch'

import { config } from '../config'
import { ApiError, type Problem } from './ApiError'
import type { paths } from './schema'
import { tokenStore, type Tokens } from './tokenStore'

/** Calls that must never trigger a token refresh (they handle 401 themselves). */
const AUTH_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/logout',
])

/** This tab's refresh in progress, shared by every request that got a 401 meanwhile. */
let refreshing: Promise<boolean> | null = null

/**
 * Gets new tokens with the refresh token. Refresh tokens are single-use and reusing one
 * logs the user out everywhere, so:
 * - requests in this tab share one refresh (`refreshing`);
 * - tabs take turns through a browser lock, and a tab that waited just uses the tokens
 *   the other tab stored, instead of refreshing again with the old token.
 * Returns false when the user has to log in again.
 */
function refreshTokens(staleRefreshToken: string): Promise<boolean> {
  const run = async (): Promise<boolean> => {
    const current = tokenStore.get()
    if (!current) return false
    if (current.refreshToken !== staleRefreshToken) return true // already refreshed elsewhere
    let response: Response
    try {
      response = await fetch(`${config.apiUrl}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      })
    } catch {
      return false // offline: keep the tokens, just fail this request
    }
    if (!response.ok) {
      tokenStore.clear() // expired or revoked: logged out
      return false
    }
    const body = (await response.json()) as Tokens
    tokenStore.set({ accessToken: body.accessToken, refreshToken: body.refreshToken })
    return true
  }
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  return locks ? locks.request('homehelp-token-refresh', run) : run()
}

function withToken(request: Request, tokens: Tokens | null): Request {
  if (tokens) request.headers.set('Authorization', `Bearer ${tokens.accessToken}`)
  return request
}

/**
 * fetch with login handled: adds the access token, and on a 401 refreshes once and
 * retries the request with the new token.
 */
export async function authFetch(request: Request): Promise<Response> {
  const tokens = tokenStore.get()
  const retry = request.clone() // a body can only be sent once
  const response = await fetch(withToken(request, tokens))

  const isAuthCall = AUTH_PATHS.has(new URL(request.url).pathname)
  if (response.status !== 401 || !tokens || isAuthCall) return response

  refreshing ??= refreshTokens(tokens.refreshToken).finally(() => {
    refreshing = null
  })
  return (await refreshing) ? fetch(withToken(retry, tokenStore.get())) : response
}

/** The typed HomeHelp API client. Paths, parameters, and bodies are checked against the spec. */
export const api = createClient<paths>({ baseUrl: config.apiUrl, fetch: authFetch })

type Result<T> = { data?: T; error?: unknown; response: Response }

/**
 * Awaits an {@link api} call and returns its data, or throws an {@link ApiError}:
 *
 * ```ts
 * const me = await call(api.GET('/api/users/me'))
 * ```
 */
export async function call<T>(request: Promise<Result<T>>): Promise<T> {
  let result: Result<T>
  try {
    result = await request
  } catch (cause) {
    throw ApiError.network(cause)
  }
  if (!result.response.ok) {
    throw new ApiError(result.response.status, (result.error ?? {}) as Problem)
  }
  return result.data as T
}
