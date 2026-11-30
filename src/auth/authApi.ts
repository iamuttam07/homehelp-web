import { api, call } from '../api/client'
import type { components } from '../api/schema'
import { tokenStore } from '../api/tokenStore'
import type { CurrentUser, Role } from '../session/types'

type UserResponse = components['schemas']['UserResponse']

export type RegistrationInput = {
  role: Extract<Role, 'CUSTOMER' | 'PROVIDER'>
  fullName: string
  email: string
  password: string
  phone?: string
}

/** Narrows the generated user type (all fields optional) to what the app relies on. */
export function toCurrentUser(user: UserResponse): CurrentUser {
  if (!user.id || !user.email || !user.fullName || !user.role) {
    throw new Error('The server returned an incomplete user')
  }
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    phone: user.phone,
  }
}

/** Loads the logged-in user (refreshing the token first if it has expired). */
export async function fetchCurrentUser(): Promise<CurrentUser> {
  return toCurrentUser(await call(api.GET('/api/users/me')))
}

/** Logs in: stores both tokens, then loads the user. Throws ApiError `invalid-credentials`. */
export async function logIn(email: string, password: string): Promise<CurrentUser> {
  const tokens = await call(api.POST('/api/auth/login', { body: { email, password } }))
  if (!tokens.accessToken || !tokens.refreshToken) {
    throw new Error('The server returned no tokens')
  }
  tokenStore.set({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken })
  return fetchCurrentUser()
}

/** Creates an account (which doesn't log in) and then logs in with it. */
export async function registerAndLogIn(input: RegistrationInput): Promise<CurrentUser> {
  await call(
    api.POST('/api/auth/register', {
      body: {
        role: input.role,
        fullName: input.fullName.trim(),
        email: input.email.trim(),
        password: input.password,
        phone: input.phone?.trim() || undefined,
      },
    }),
  )
  return logIn(input.email.trim(), input.password)
}

/**
 * Logs out: revokes the refresh token on the server (best effort; logging out works
 * offline too) and forgets both tokens.
 */
export async function logOut(): Promise<void> {
  const tokens = tokenStore.get()
  tokenStore.clear()
  if (tokens) {
    await call(api.POST('/api/auth/logout', { body: { refreshToken: tokens.refreshToken } })).catch(
      () => undefined,
    )
  }
}
