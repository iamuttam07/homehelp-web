import type { DayOfWeek, Window } from './queries'

export const DAYS: { day: DayOfWeek; label: string }[] = [
  { day: 'MONDAY', label: 'Monday' },
  { day: 'TUESDAY', label: 'Tuesday' },
  { day: 'WEDNESDAY', label: 'Wednesday' },
  { day: 'THURSDAY', label: 'Thursday' },
  { day: 'FRIDAY', label: 'Friday' },
  { day: 'SATURDAY', label: 'Saturday' },
  { day: 'SUNDAY', label: 'Sunday' },
]

export const MAX_WINDOWS_PER_DAY = 4

/** 00:00, 00:15, ... 23:45: the API only accepts quarter hours. */
export const QUARTER_HOURS = Array.from(
  { length: 96 },
  (_, i) =>
    `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`,
)

/** The same rules the API checks, so mistakes show before saving. One message per problem. */
export function weekProblems(windows: Window[]): string[] {
  const problems: string[] = []
  for (const { day, label } of DAYS) {
    const list = windows
      .filter((w) => w.dayOfWeek === day)
      .sort((a, b) => a.start.localeCompare(b.start))
    if (list.length > MAX_WINDOWS_PER_DAY)
      problems.push(`${label}: at most ${MAX_WINDOWS_PER_DAY} time ranges.`)
    for (const w of list) {
      if (w.end <= w.start) problems.push(`${label}: ${w.start}-${w.end} ends before it starts.`)
    }
    for (let i = 1; i < list.length; i++) {
      if (list[i].start < list[i - 1].end) {
        problems.push(
          `${label}: ${list[i].start}-${list[i].end} overlaps ${list[i - 1].start}-${list[i - 1].end}.`,
        )
      }
    }
  }
  return problems
}
