import { useSyncExternalStore } from 'react'

// A clock that ticks every quarter second and reads in whole seconds, so components only
// re-render when the displayed second changes, and always see the current time.
function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 250)
  return () => clearInterval(timer)
}
const currentSecond = () => Math.floor(Date.now() / 1000)

/** The current time in milliseconds, re-rendering about once a second. */
export function useNow(): number {
  return useSyncExternalStore(subscribe, currentSecond) * 1000
}

/** Whole seconds left until {@code until} (an ISO instant); 0 once it has passed. */
export function useCountdown(until: string | undefined): number {
  const nowSecond = useSyncExternalStore(subscribe, currentSecond)
  if (!until) return 0
  return Math.max(0, Math.floor((Date.parse(until) - nowSecond * 1000) / 1000))
}

/** `9:05` */
export function formatCountdown(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}
