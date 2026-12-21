import { expect, test } from '@playwright/test';

test('новые поля высоты видны в API; страница предпочитает значение сервера', async ({ page }) => {
  const destinationsResponse = await page.request.get('/api/v1/destinations');
  expect(destinationsResponse.ok()).toBeTruthy();
  const destinations = (await destinationsResponse.json()).data as Array<{ id: string; name: string; altitudeMeters: number | null }>;
  const destination = destinations.find((item) => item.name.includes('Искандеркуль'));
  expect(destination).toBeDefined();
  expect(destination).toHaveProperty('altitudeMeters');

  const staysResponse = await page.request.get('/api/v1/guesthouses?PageSize=1');
  expect(staysResponse.ok()).toBeTruthy();
  const stays = (await staysResponse.json()).data as Array<{ altitudeMeters: number | null }>;
  expect(stays[0]).toHaveProperty('altitudeMeters');

  await page.route(`**/api/v1/destinations/${destination!.id}`, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.altitudeMeters = 4321;
    await route.fulfill({ response, json: body });
  });
  await page.goto(`/destinations/${destination!.id}`);
  await expect(page.getByText(/4[\s\u00a0]321/).first()).toBeVisible();
});

test('высота на карточках туров и домов поясняется при наведении и фокусе ссылки', async ({ page }) => {
  await page.goto('/');
  for (const section of ['#weekend', '#guesthouses']) {
    const badge = page.locator(section + ' article .elevation-badge').first();
    const hint = badge.locator('.elevation-hint');
    await expect(badge.locator('svg')).toBeVisible();
    await expect(hint).toBeHidden();
    await badge.hover();
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText('Высота над уровнем моря');
    await page.mouse.move(0, 0);
    await expect(hint).toBeHidden();
    await page.keyboard.press('Tab');
    await badge.locator('..').focus();
    await expect(hint).toBeVisible();
  }
});
