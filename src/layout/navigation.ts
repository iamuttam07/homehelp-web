import type { Role } from '../session/types'

export interface NavItem {
  label: string
  to: string
}

/** Main links in the header, by who is looking. Visitors get public links only. */
export function navItemsFor(role: Role | null): NavItem[] {
  switch (role) {
    case 'CUSTOMER':
      return [
        { label: 'Services', to: '/services' },
        { label: 'My bookings', to: '/bookings' },
      ]
    case 'PROVIDER':
      return [
        { label: 'Jobs', to: '/provider/jobs' },
        { label: 'Onboarding', to: '/provider/onboarding' },
        { label: 'Earnings', to: '/provider/earnings' },
        { label: 'Reviews', to: '/provider/reviews' },
      ]
    case 'ADMIN':
      return [
        { label: 'Provider approvals', to: '/admin/providers' },
        { label: 'Bookings', to: '/admin/bookings' },
      ]
    default:
      return [{ label: 'Services', to: '/services' }]
  }
}

export const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: 'Customer',
  PROVIDER: 'Provider',
  ADMIN: 'Admin',
}
