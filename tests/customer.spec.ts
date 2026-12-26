import { test, expect } from '@playwright/test';
test('public visitors can only browse and manage their own simulated bookings', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Book Toyota Fortuner', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Demo role')).toHaveCount(0);
  await expect(page.locator('nav button')).toHaveText(['Discover', 'My bookings']);
  await page.getByRole('button', { name: 'Book Toyota Fortuner', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm reservation' }).click();
  await expect(page.getByText('confirmed', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'My bookings' }).click();
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Confirm cancellation' }).click();
  await expect(page.getByText('cancelled', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Toggle navigation').click();
  await expect(page.locator('nav button')).toHaveText(['Discover', 'My bookings']);
  await expect(page.getByLabel('Demo role')).toHaveCount(0);
});
