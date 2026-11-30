/** Formats an amount of money, e.g. `£75.00`. */
export function formatMoney(amount: number | undefined, currency = 'GBP'): string {
  if (amount === undefined) return ''
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount)
}

/** Formats a duration in minutes, e.g. `1 hr 30 min`, `45 min`, `2 hr`. */
export function formatDuration(minutes: number | undefined): string {
  if (minutes === undefined) return ''
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} min`
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`
}
