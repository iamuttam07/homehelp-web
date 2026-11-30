import type { OnboardingStatus } from './queries'

/** How each onboarding status is shown, to providers and admins. */
export const ONBOARDING_STATUS: Record<OnboardingStatus, { label: string; color: string }> = {
  ONBOARDING: { label: 'Setting up', color: 'gray' },
  PENDING_REVIEW: { label: 'Waiting for review', color: 'blue' },
  APPROVED: { label: 'Approved', color: 'teal' },
  REJECTED: { label: 'Changes needed', color: 'orange' },
}
