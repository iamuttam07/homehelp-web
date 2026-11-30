import type { Role } from '../session/types'

/** Where each role lands after logging in, when there's no page to go back to. */
export function homeFor(role: Role): string {
  switch (role) {
    case 'PROVIDER':
      return '/provider/jobs'
    case 'ADMIN':
      return '/admin/providers'
    default:
      return '/'
  }
}

/**
 * The `?next=` page to return to after logging in, if it's safe: only paths inside this
 * app (so a crafted link can't send people to another site), and never back to the
 * login or sign-up pages.
 */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  if (next.startsWith('/login') || next.startsWith('/register')) return null
  return next
}
