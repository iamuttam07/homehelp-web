import type { BookingStatus } from './queries'

export const STATUS_LABELS: Record<BookingStatus, string> = {
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
}

export const STATUS_COLORS: Record<BookingStatus, string> = {
  CONFIRMED: 'blue',
  IN_PROGRESS: 'yellow',
  COMPLETED: 'teal',
  CANCELLED: 'gray',
}

/**
 * The backend's booking rules (BookingPolicy), so the UI can explain them before the
 * user acts. The server still decides.
 */
export const POLICY = {
  freeChangeHours: 24,
  lateFeePercent: 25,
  maxReschedules: 2,
}

/** True when the start is less than 24 hours away (cancelling then costs a fee). */
export function isWithinFreeChangeCutoff(start: string | undefined, now = Date.now()): boolean {
  return !!start && Date.parse(start) - now < POLICY.freeChangeHours * 3_600_000
}

/** The late fee and refund for an amount, rounded to pennies like the server. */
export function lateCancellationSplit(amount: number): { fee: number; refund: number } {
  const fee = Math.round(amount * POLICY.lateFeePercent) / 100
  return { fee, refund: Math.round((amount - fee) * 100) / 100 }
}
