import { createContext } from 'react'

import type { CurrentUser } from './types'

export interface Session {
  /** The logged-in user, or null for a visitor. */
  user: CurrentUser | null
  /** 'loading' while saved tokens are being checked on start-up. */
  status: 'loading' | 'ready'
  /** True after the user chose to log out (as opposed to the session expiring). */
  loggedOut: boolean
  setUser: (user: CurrentUser | null) => void
  /** Revokes the refresh token, forgets the tokens and the user, and empties cached data. */
  logOut: () => Promise<void>
}

export const SessionContext = createContext<Session | null>(null)
