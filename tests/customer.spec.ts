import { test, expect } from '@playwright/test';
test('public visitors can only browse and manage their own simulated bookings', async ({
  page,
}) => {
  await page.route('**/rest/v1/rpc/customer_fleet', (route) =>
    route.fulfill({
      json: [
        {
          id: 'v1',
          name: 'Toyota Fortuner',
          type: 'SUV',
          seats: 7,
          active: true,
          rate: 22000,
          transmission: 'Automatic',
          fuel: 'Diesel',
        },
      ],
    }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Customer sign in' })).toBeVisible();
  await expect(page.locator('nav')).toHaveCount(0);
  await page.getByText('New to RentWheels? Create account').click();
  await expect(page.getByLabel('Confirm password')).toBeVisible();
  await page.getByText('Already registered? Sign in').click();
  const uid = '11111111-1111-4111-8111-111111111111';
  const user = {
    id: uid,
    email: 'customer@example.test',
    role: 'authenticated',
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  await page.route('**/auth/v1/token*', (route) =>
    route.fulfill({
      json: {
        access_token: 'header.payload.signature',
        refresh_token: 'test',
        expires_in: 3600,
        token_type: 'bearer',
        user,
      },
    }),
  );
  await page.route('**/rest/v1/profiles*', (route) =>
    route.fulfill({ json: [{ id: uid, role: 'customer' }] }),
  );
  await page.route('**/auth/v1/logout*', (route) => route.fulfill({ status: 204 }));
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('example-customer');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Book Toyota Fortuner', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Demo role')).toHaveCount(0);
  await expect(page.locator('nav button')).toHaveText([
    'Discover',
    'My bookings',
    'Reviews & wishlist',
  ]);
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
  await expect(page.locator('nav button')).toHaveText([
    'Discover',
    'My bookings',
    'Reviews & wishlist',
  ]);
  await expect(page.getByLabel('Demo role')).toHaveCount(0);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Customer sign in' })).toBeVisible();
  await expect(page.locator('nav')).toHaveCount(0);
});
