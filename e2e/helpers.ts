import { expect, type APIRequestContext, type Page } from '@playwright/test'

const API = process.env.VITE_API_URL ?? 'http://localhost:8080'

export const DEMO_PASSWORD = 'demo-password'

export const demo = {
  customer: 'demo.customer@homehelp.dev',
  plumber: 'demo.plumber@homehelp.dev',
  admin: 'demo.admin@homehelp.dev',
}

/** An email no other run has used, so journeys can be repeated on the same database. */
export function uniqueEmail(prefix: string) {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1000)}@example.com`
}

export async function logIn(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.goto('/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible()
}

/** The header's main links (desktop). */
export function mainNav(page: Page) {
  return page.getByRole('navigation', { name: 'Main' })
}

/** Cancels a booking through the admin API if it's still open (clean-up after a failed run). */
export async function cancelIfOpen(request: APIRequestContext, bookingId: string) {
  const login = await request.post(`${API}/api/auth/login`, {
    data: { email: demo.admin, password: DEMO_PASSWORD },
  })
  const { accessToken } = (await login.json()) as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const booking = await request.get(`${API}/api/bookings/${bookingId}`, { headers })
  const { status } = (await booking.json()) as { status: string }
  if (status === 'CONFIRMED' || status === 'IN_PROGRESS') {
    await request.post(`${API}/api/admin/bookings/${bookingId}/cancel`, {
      headers,
      data: { reason: 'E2E clean-up after a failed run' },
    })
  }
}
