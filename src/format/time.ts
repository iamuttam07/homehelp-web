/**
 * Dates and times shown in the user's own time zone. The API takes and returns the
 * same zone (`timeZone=`), so what the user sees and what the server means match.
 */

const FALLBACK_ZONE = 'Europe/London'

/** The browser's IANA time zone, e.g. `Europe/London`. */
export function userTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || FALLBACK_ZONE
  } catch {
    return FALLBACK_ZONE
  }
}

/** `YYYY-MM-DD` for an instant, in the given zone. */
export function isoDate(instant: Date, timeZone: string): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant)
}

/** The next {@code count} calendar days starting today, as `YYYY-MM-DD` in the zone. */
export function nextDays(count: number, timeZone: string, now = new Date()): string[] {
  const days: string[] = []
  // Step in whole days from today's noon, so clock changes never skip or repeat a day.
  const start = new Date(`${isoDate(now, timeZone)}T12:00:00Z`)
  for (let i = 0; i < count; i++) {
    days.push(isoDate(new Date(start.getTime() + i * 86_400_000), 'UTC'))
  }
  return days
}

/** `09:30`, in the zone. */
export function formatTime(iso: string | undefined, timeZone: string): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )
}

/** `Mon 30 Nov`, from a `YYYY-MM-DD` date. */
export function formatDay(date: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${date}T12:00:00Z`))
}

/** `Monday, 30 November 2026`, from an instant, in the zone. */
export function formatLongDate(iso: string | undefined, timeZone: string): string {
  if (!iso) return ''
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(iso))
}
