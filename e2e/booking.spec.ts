import { expect, test, type Page } from '@playwright/test'

import { cancelIfOpen, demo, logIn, uniqueEmail } from './helpers.ts'

/** Shoreditch, inside the demo plumber's service area. */
const SHOREDITCH = { latitude: 51.5246, longitude: -0.0786 }

/** Clicks through the days until one has free times, and holds the first. */
async function holdFirstFreeTime(page: Page) {
  const days = page.getByRole('radiogroup', { name: 'Date' }).getByRole('radio')
  const count = await days.count()
  for (let i = 1; i < count; i++) {
    await days.nth(i).click()
    // Each time is a chip: a hidden radio with a visible label.
    const times = page.getByRole('group', { name: 'Times' }).locator('label')
    const none = page.getByText('No free times on this day')
    await expect(times.first().or(none)).toBeVisible()
    if (await times.count()) {
      const label = (await times.first().innerText()).trim()
      await times.first().click()
      return label
    }
  }
  throw new Error('No free times in the next 30 days')
}

test.use({ geolocation: SHOREDITCH, permissions: ['geolocation'] })

test('a new customer books a leak repair, the plumber is told, and the customer cancels', async ({
  page,
  browser,
  request,
}) => {
  const email = uniqueEmail('e2e.customer')

  await test.step('sign up', async () => {
    await page.goto('/register')
    await page.getByLabel('Full name').fill('Erin Example')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill('correct-horse-1')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible()
  })

  await test.step('add an address while booking', async () => {
    await page.goto('/book/leak-repair')
    await expect(page.getByRole('heading', { name: 'Book Leak repair' })).toBeVisible()
    await page.getByRole('button', { name: 'Add an address' }).click()
    const dialog = page.getByRole('dialog', { name: 'Add address' })
    await dialog.getByLabel('Label (optional)').fill('Home')
    await dialog.getByLabel('Address line 1').fill('1 Shoreditch High Street')
    await dialog.getByLabel('City').fill('London')
    await dialog.getByLabel('Postcode').fill('E1 6PG')
    await dialog.getByRole('button', { name: 'Use my location' }).click()
    await dialog.getByRole('button', { name: /^Save/ }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText('1 Shoreditch High Street, London, E1 6PG')).toBeVisible()
  })

  let bookingUrl = ''
  let provider = ''
  await test.step('pick a time, hold it, and confirm', async () => {
    await holdFirstFreeTime(page)
    await expect(page.getByText(/Held for \d+:\d\d/)).toBeVisible()
    await page.getByLabel('Notes for the provider (optional)').fill('E2E test booking')
    await page.getByRole('button', { name: /Confirm booking/ }).click()
    await expect(page.getByText('Booking confirmed')).toBeVisible()
    provider = (await page.getByText(/^Provider: /).innerText()).replace('Provider: ', '')
    await page.getByRole('link', { name: 'View booking' }).click()
    await expect(page.getByText('Confirmed', { exact: true })).toBeVisible()
    bookingUrl = new URL(page.url()).pathname
  })

  try {
    await providerAndCancelSteps()
  } finally {
    // If a step failed, don't leave the booking holding the provider's time.
    await cancelIfOpen(request, bookingUrl.split('/').pop()!)
  }

  async function providerAndCancelSteps() {
    await test.step('the plumber gets a notification and sees the job', async () => {
      // With only the demo data, the demo plumber is the one leak-repair provider near
      // Shoreditch. A database with other providers may assign someone else.
      if (provider !== 'Ravi Kumar') {
        test.info().annotations.push({
          type: 'skipped step',
          description: `Assigned to ${provider}, not the demo plumber; provider side not checked.`,
        })
        return
      }
      const plumberContext = await browser.newContext()
      const plumber = await plumberContext.newPage()
      await logIn(plumber, demo.plumber)
      await plumber.getByRole('link', { name: /^Notifications, \d+ unread/ }).click()
      // Newest first: the booking just made.
      await plumber
        .getByRole('article', { name: 'New booking (unread)' })
        .first()
        .getByRole('link')
        .click()
      await expect(plumber.getByText('Erin Example', { exact: false })).toBeVisible()
      await expect(plumber.getByText('E2E test booking')).toBeVisible()
      expect(new URL(plumber.url()).pathname).toBe(bookingUrl)
      await plumberContext.close()
    })

    await test.step('the customer cancels for a full refund', async () => {
      await page.getByRole('button', { name: 'Cancel booking' }).click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('Reason (optional)').fill('Plans changed')
      await dialog.getByRole('button', { name: 'Cancel booking' }).click()
      await expect(page.getByText('Cancelled', { exact: true }).first()).toBeVisible()
      await expect(page.getByText('Refunded', { exact: true })).toBeVisible()
    })
  }
})
