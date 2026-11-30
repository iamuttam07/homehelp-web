/**
 * Where the login tokens live.
 *
 * Both tokens are kept in localStorage so a reload keeps you logged in and all tabs
 * share them. (localStorage is readable by any script on the page, so the app must
 * never render untrusted HTML; that's the trade-off of keeping this simple.)
 */
const KEY = 'homehelp.tokens'

export interface Tokens {
  accessToken: string
  refreshToken: string
}

type Listener = (tokens: Tokens | null) => void

const listeners = new Set<Listener>()

function read(): Tokens | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Tokens>
    return parsed.accessToken && parsed.refreshToken
      ? { accessToken: parsed.accessToken, refreshToken: parsed.refreshToken }
      : null
  } catch {
    return null
  }
}

function notify(tokens: Tokens | null) {
  listeners.forEach((listener) => listener(tokens))
}

// Another tab logged in, refreshed, or logged out.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === KEY || event.key === null) notify(read())
  })
}

export const tokenStore = {
  get: read,

  set(tokens: Tokens) {
    localStorage.setItem(KEY, JSON.stringify(tokens))
    notify(tokens)
  },

  clear() {
    localStorage.removeItem(KEY)
    notify(null)
  },

  /** Called whenever the tokens change, in this tab or another. Returns an unsubscribe function. */
  subscribe(listener: Listener): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
}
