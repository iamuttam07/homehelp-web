import { expect, test } from '@playwright/test'

test('a visitor browses the catalog and is asked to log in to book', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('HomeHelp · home services')
  await page.getByRole('link', { name: 'Browse services' }).click()

  await expect(page.getByRole('heading', { name: 'Services', level: 2 })).toBeVisible()
  await page.getByLabel('Search').fill('leak')
  await expect(page).toHaveURL(/q=leak/)
  await page.getByRole('link', { name: 'Leak repair' }).click()

  await expect(page.getByRole('heading', { name: 'Leak repair' })).toBeVisible()
  await expect(page).toHaveTitle('Leak repair · HomeHelp')
  await page.getByRole('link', { name: 'Book this service' }).click()

  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible()
  await expect(page).toHaveURL(/\/login\?next=%2Fbook%2Fleak-repair/)
})
