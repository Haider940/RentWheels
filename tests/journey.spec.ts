import { test, expect } from '@playwright/test';
test('customer booking, admin pickup/return, reports and mobile browsing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Find your perfect drive.' })).toBeVisible();
  await page.getByRole('button', { name: 'Book Toyota Fortuner', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByLabel('Professional driver').check();
  await page.getByRole('button', { name: 'Confirm reservation' }).click();
  await expect(page.getByRole('heading', { name: 'Your journeys.' })).toBeVisible();
  await expect(page.getByText('confirmed', { exact: true })).toBeVisible();
  await page.getByLabel('Demo role').selectOption('admin');
  await page.getByRole('button', { name: 'Bookings', exact: true }).click();
  await page.getByLabel('Assign driver').selectOption('demo-driver');
  await page.getByRole('button', { name: 'Record pickup' }).click();
  await page.getByRole('dialog').getByLabel('Fuel level (%)').fill('100');
  await page.getByLabel('Condition / maintenance notes').fill('Clean at pickup; full tank.');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByText('active', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Record return' }).click();
  await page.getByRole('dialog').getByLabel('Fuel level (%)').fill('70');
  await page.getByLabel('Condition / maintenance notes').fill('Returned clean; no damage.');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByText('completed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Refund deposit' }).click();
  await page.getByRole('button', { name: 'Revenue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Return ledger' })).toBeVisible();
  await expect(page.locator('.ledger tbody tr')).toHaveCount(1);
  await page.getByLabel('From', { exact: true }).fill('2099-01-01');
  await expect(page.getByText('No completed returns')).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export CSV' }).click();
  expect((await download).suggestedFilename()).toContain('simulated-revenue');
  await page.reload();
  await page.getByLabel('Demo role').selectOption('admin');
  await page.getByRole('button', { name: 'Revenue', exact: true }).click();
  await expect(page.locator('.ledger tbody tr')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.getByRole('button', { name: 'Reports', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Vehicle performance' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Toyota Fortuner', exact: true })).toBeVisible();
  await page.getByLabel('Demo role').selectOption('driver');
  await page.getByRole('button', { name: 'My assignments' }).click();
  await expect(page.getByRole('heading', { name: 'Your assignments.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Toyota Fortuner' })).toBeVisible();
  await page.getByLabel('Demo role').selectOption('customer');
  await expect(page.getByRole('heading', { name: 'Find your perfect drive.' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/mobile-preview.png', fullPage: true });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: 'test-results/desktop-preview.png', fullPage: true });
  expect(errors).toEqual([]);
});
test('concurrent booking attempts have one winner and server enforces roles', async ({
  request,
}) => {
  const start = new Date(Date.now() + 10 * 86400000).toISOString(),
    end = new Date(Date.now() + 12 * 86400000).toISOString();
  const payload = {
    action: 'book',
    payload: { vehicleId: 'v2', start, end, extras: [], payment: 'cash' },
  };
  const responses = await Promise.all([
    request.post('/api/action', { data: payload }),
    request.post('/api/action', { data: payload }),
  ]);
  expect(responses.map((r) => r.status()).sort()).toEqual([201, 400]);
  const denied = await request.post('/api/action', {
    data: { action: 'service', payload: { vehicleId: 'v2' } },
  });
  expect(denied.status()).toBe(400);
});
test('fleet maintenance blocks availability and admin pricing changes new quotes', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await page.getByLabel('Demo role').selectOption('fleet_manager');
  await page.getByRole('button', { name: 'Fleet & maintenance' }).click();
  const card = page
    .locator('.fleet-card')
    .filter({ has: page.getByRole('heading', { name: 'Toyota Corolla Altis', exact: true }) });
  await card.getByRole('button', { name: 'Schedule block' }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Condition / maintenance notes')
    .fill('Brake inspection');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('Demo role').selectOption('customer');
  await page.getByRole('button', { name: 'Find your drive' }).click();
  await expect(
    page.getByRole('button', { name: 'Book Toyota Corolla Altis', exact: true }),
  ).toBeDisabled();
  await page.getByLabel('Demo role').selectOption('fleet_manager');
  await page.getByRole('button', { name: 'Fleet & maintenance' }).click();
  await card.getByRole('button', { name: 'Log service' }).click();
  await page.getByLabel('Appointment to close').selectOption({ index: 1 });
  await page.getByLabel('Service type').selectOption('Brakes');
  await expect(page.getByLabel('Reset routine service interval')).not.toBeChecked();
  await page.getByLabel('Cost (PKR)').fill('3500');
  await page.getByLabel('Service performed').fill('Brake inspection complete');
  await page.getByRole('button', { name: 'Save record' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByLabel('Demo role').selectOption('admin');
  await page.getByRole('button', { name: 'Pricing & team' }).click();
  await page.getByLabel('Driver per day (PKR)').fill('3000');
  await page.getByRole('button', { name: 'Save policies' }).click();
  await expect(page.getByLabel('Driver per day (PKR)')).toHaveValue('3000');
  const q = await request.post('/api/quote', {
    data: {
      vehicleId: 'v3',
      start: new Date(Date.now() + 20 * 86400000).toISOString(),
      end: new Date(Date.now() + 21 * 86400000).toISOString(),
      driver: true,
      extras: [],
    },
  });
  expect((await q.json()).driver).toBe(3000);
  await page.screenshot({ path: 'test-results/admin-preview.png', fullPage: true });
});

test('fleet cancellation preserves history and the service dialog fits mobile', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Demo role').selectOption('fleet_manager');
  await expect(page.getByRole('button', { name: 'Revenue', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Fleet & maintenance' }).click();
  const card = page.locator('.fleet-card').filter({ hasText: 'Toyota Corolla Altis' });
  await page.getByLabel('Search fleet').fill('Corolla');
  await expect(card).toBeVisible();
  await card.getByText('Schedule block').click();
  await page.getByLabel('Condition / maintenance notes').fill('Workshop check');
  await page.getByText('Save record').click();
  await card.getByText('Cancel block').click();
  await page.getByLabel('Cancellation reason').fill('Workshop closed');
  await page.getByText('Confirm cancellation').click();
  await expect(page.getByText(/Cancelled: Workshop closed/)).toBeVisible();
  await card.getByText('Log service').click();
  await page.setViewportSize({ width: 375, height: 812 });
  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible();
  expect(await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
  await expect(modal.getByLabel('Appointment to close')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
});

test('customer feedback and staff replies; admin uploads a vehicle photo and specifications', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reviews & wishlist' }).click();
  await page.getByRole('button', { name: '5 stars' }).click();
  await page.getByLabel('Vehicle or service').fill('Toyota Fortuner');
  await page.getByLabel('Message', { exact: true }).fill('Excellent pickup');
  await page.getByText('Send review', { exact: true }).click();
  await expect(page.getByText('Excellent pickup')).toBeVisible();
  await page.getByRole('button', { name: 'Wishlist', exact: true }).click();
  await page.getByLabel('Make and model').fill('Honda City');
  await page.getByLabel(/What would you like/).fill('Automatic');
  await page.getByText('Add to wishlist').click();
  await expect(page.getByRole('heading', { name: 'Honda City' })).toBeVisible();
  await page.getByRole('button', { name: 'Complaint', exact: true }).click();
  await page.getByLabel('Subject').fill('Pickup issue');
  await page.getByLabel('Message', { exact: true }).fill('Please follow up');
  await page.getByText('Send complaint', { exact: true }).click();
  await page.getByLabel('Demo role').selectOption('admin');
  await page.getByRole('button', { name: 'Feedback', exact: true }).click();
  const entry = page.locator('.feedback-item').filter({ hasText: 'Pickup issue' });
  await entry.locator('summary').click();
  await entry.getByLabel('Reply').fill('We are checking');
  await entry.getByLabel('Status').selectOption('In progress');
  await entry.getByText('Save response').click();
  await expect(entry).toContainText('In progress');
  await page.getByRole('button', { name: 'Fleet & maintenance' }).click();
  await page.getByText('Add vehicle').click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Vehicle name').fill('Honda City');
  await modal
    .locator('input[type=file]')
    .setInputFiles({
      name: 'car.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64',
      ),
    });
  await expect(modal.getByAltText('Vehicle preview')).toBeVisible();
  await modal.getByLabel('Model year').fill('2025');
  await modal.getByLabel('Fuel').selectOption('Hybrid');
  await modal.getByLabel('Description & features').fill('Leather seats and reversing camera');
  await modal.getByLabel('Registration plate').fill('DEMO-777');
  await modal.getByLabel('Daily rate').fill('8200');
  await modal.getByText('Save record').click();
  await expect(modal).toHaveCount(0);
  await page.getByLabel('Demo role').selectOption('customer');
  await expect(page.getByAltText('Honda City')).toBeVisible();
  await expect(page.getByText('Leather seats and reversing camera')).toBeVisible();
  await page.getByRole('button', { name: 'Reviews & wishlist' }).click();
  await expect(page.getByText('We are checking')).toBeVisible();
});
