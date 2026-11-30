import type { components } from '../api/schema'

type UserResponse = components['schemas']['UserResponse']

/** Roles as returned by the API in `role`. */
export type Role = NonNullable<UserResponse['role']>

/**
 * The logged-in user, from GET /api/users/me. The generated type marks every field
 * optional (the spec doesn't say which are always present); these four always are.
 */
export interface CurrentUser {
  id: string
  email: string
  fullName: string
  role: Role
  phone?: string
}
