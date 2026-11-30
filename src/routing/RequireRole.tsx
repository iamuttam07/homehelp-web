import { Center, Loader } from '@mantine/core'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'

import { ForbiddenPage } from '../pages/ForbiddenPage'
import type { Role } from '../session/types'
import { useSession } from '../session/useSession'

/**
 * Guards a page:
 * - while the saved login is being checked, it shows a spinner;
 * - visitors are sent to the login page (and back afterwards via {@code ?next=}), except
 *   right after logging out, which goes home;
 * - logged-in users without one of the roles see "No access".
 * Without {@code roles}, any logged-in user may enter.
 */
export function RequireRole({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user, status, loggedOut } = useSession()
  const location = useLocation()

  if (status === 'loading') {
    return (
      <Center py="xl">
        <Loader aria-label="Loading" />
      </Center>
    )
  }
  if (!user && loggedOut) {
    // The user just logged out here: go home, not to the login page.
    return <Navigate to="/" replace />
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search)
    return <Navigate to={`/login?next=${next}`} replace />
  }
  if (roles && !roles.includes(user.role)) {
    return <ForbiddenPage />
  }
  return children
}
