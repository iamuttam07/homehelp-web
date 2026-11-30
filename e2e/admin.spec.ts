import { expect, test } from '@playwright/test'

import { demo, logIn, mainNav } from './helpers.ts'

test('an admin reviews providers and looks through bookings', async ({ page }) => {
  await logIn(page, demo.admin)
  await expect(page).toHaveURL('/admin/providers')
  await expect(page.getByRole('heading', { name: 'Provider approvals' })).toBeVisible()

  // Filters are segmented controls: hidden radios with visible labels.
  // The approved demo plumber is in the Approved list, with a full profile.
  await page.getByRole('radiogroup', { name: 'Status' }).getByText('Approved').click()
  await page.getByRole('link', { name: /Ravi Kumar/ }).click()
  await expect(page.getByRole('heading', { name: 'Ravi Kumar' })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Services' }).getByText('Leak repair'),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0)

  await mainNav(page).getByRole('link', { name: 'Bookings' }).click()
  await page.getByRole('radiogroup', { name: 'Status' }).getByText('Completed').click()
  await page
    .getByRole('link', { name: /Leak repair for Asha Patel/ })
    .first()
    .click()
  await expect(page.getByRole('link', { name: '← Bookings' })).toBeVisible()
  await expect(page.getByText('Ravi Kumar')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cancel booking' })).toHaveCount(0)
})
