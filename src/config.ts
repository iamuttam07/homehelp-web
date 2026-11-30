/** Runtime settings, read from Vite environment variables (see .env.example). */
export const config = {
  /** Base URL of the HomeHelp API, without a trailing slash. */
  apiUrl: (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/+$/, ''),
}
