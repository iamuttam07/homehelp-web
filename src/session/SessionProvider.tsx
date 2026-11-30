import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { tokenStore } from '../api/tokenStore'
import { fetchCurrentUser, logOut as logOutOnServer } from '../auth/authApi'
import { SessionContext } from './sessionContext'
import type { CurrentUser } from './types'

/**
 * Holds who is logged in.
 *
 * - On start-up, saved tokens are used to load the user (status 'loading' meanwhile).
 *   Tests pass {@code initialUser} (a user, or null for a visitor) to skip that.
 * - When the tokens disappear (a refresh failed, or another tab logged out), the user is
 *   cleared too.
 */
export function SessionProvider({
  initialUser,
  children,
}: {
  initialUser?: CurrentUser | null
  children: ReactNode
}) {
  const queryClient = useQueryClient()
  // Decided once, on start-up: is there a saved login to check?
  const [restoring] = useState(() => initialUser === undefined && tokenStore.get() !== null)
  const [user, setUserState] = useState<CurrentUser | null>(initialUser ?? null)
  const [loggedOut, setLoggedOut] = useState(false)

  const setUser = useCallback((next: CurrentUser | null) => {
    setUserState(next)
    if (next) setLoggedOut(false)
  }, [])
  const [status, setStatus] = useState<'loading' | 'ready'>(restoring ? 'loading' : 'ready')

  useEffect(() => {
    if (!restoring) return
    let cancelled = false
    fetchCurrentUser()
      .then((me) => !cancelled && setUserState(me))
      .catch(() => !cancelled && setUserState(null))
      .finally(() => !cancelled && setStatus('ready'))
    return () => {
      cancelled = true
    }
  }, [restoring])

  useEffect(
    () =>
      tokenStore.subscribe((tokens) => {
        if (!tokens) setUserState(null)
      }),
    [],
  )

  const logOut = useCallback(async () => {
    // Marked first, so guarded pages send the user home rather than to the login page.
    setLoggedOut(true)
    await logOutOnServer()
    setUserState(null)
    queryClient.clear()
  }, [queryClient])

  const value = useMemo(
    () => ({ user, status, loggedOut, setUser, logOut }),
    [user, status, loggedOut, setUser, logOut],
  )
  return <SessionContext value={value}>{children}</SessionContext>
}
