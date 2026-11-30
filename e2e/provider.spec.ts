import { expect, test } from '@playwright/test'

import { demo, logIn, mainNav } from './helpers.ts'

test('the demo plumber checks jobs, earnings, reviews, and onboarding', async ({ page }) => {
  await logIn(page, demo.plumber)
  await expect(page).toHaveURL('/provider/jobs')
  await expect(page.getByRole('link', { name: /Leak repair for Asha Patel/ }).first()).toBeVisible()

  await mainNav(page).getByRole('link', { name: 'Earnings' }).click()
  await expect(page.getByRole('heading', { name: 'Earnings' })).toBeVisible()
  await expect(page.getByLabel(/Net earnings/)).toBeVisible()

  await mainNav(page).getByRole('link', { name: 'Reviews' }).click()
  await expect(page.getByText(/from \d+ reviews?/)).toBeVisible()

  await mainNav(page).getByRole('link', { name: 'Onboarding' }).click()
  await expect(
    page.getByRole('region', { name: 'Status' }).getByText('Approved', { exact: true }),
  ).toBeVisible()
})
