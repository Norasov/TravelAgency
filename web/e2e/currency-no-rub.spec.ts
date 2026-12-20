import { expect, test } from '@playwright/test';
import { DEMO, signIn } from './session';

test('только TJS и USD даже со старой настройкой EUR', async ({ page }) => {
  const response = await page.request.get('/api/v1/currencies');
  expect(response.status()).toBe(200);
  const codes = ((await response.json()).data as Array<{ code: string }>).map((item) => item.code);
  expect(codes.sort()).toEqual(['TJS', 'USD']);
  await page.addInitScript(() => {
    localStorage.setItem('ta.prefs', JSON.stringify({ state: { language: 'ru', currency: 'EUR', currencyManual: true }, version: 2 }));
  });
  await page.goto('/tours');
  await expect(page.getByRole('button', { name: /Валюта цен/ })).toHaveCount(0);
  await expect(page.getByText(/≈ \$/).first()).toBeVisible();
  await expect(page.getByText(/€|EUR|RUB/)).toHaveCount(0);
});

test('профиль клиента не предлагает выбор валюты', async ({ page }) => {
  await signIn(page, DEMO.client);
  await page.goto('/account/profile');
  await page.getByRole('button', {name:'Редактировать'}).click();
  await expect(page.getByLabel('Язык писем')).toBeVisible();
  await expect(page.getByLabel('Валюта в кабинете и письмах')).toHaveCount(0);
});
