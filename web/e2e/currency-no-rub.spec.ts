import { expect, test } from '@playwright/test';
import { DEMO, signIn } from './session';

test('курс и ориентировочные цены не предлагают рубль', async ({ page }) => {
  const response = await page.request.get('/api/v1/currencies');
  expect(response.status()).toBe(200);
  const codes = ((await response.json()).data as Array<{ code: string }>).map((item) => item.code);
  expect(codes).toEqual(['TJS', 'EUR', 'USD']);

  await page.addInitScript(() => {
    localStorage.setItem('ta.prefs', JSON.stringify({ state: { language: 'ru', currency: 'RUB', currencyManual: true }, version: 1 }));
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Валюта цен: сомони' })).toBeVisible();
  await page.getByRole('button', { name: 'Валюта цен: сомони' }).click();
  const options = page.getByRole('menuitemradio');
  await expect(options).toHaveCount(3);
  await expect(options.filter({ hasText: 'RUB' })).toHaveCount(0);
});

test('профиль клиента предлагает только TJS, USD и EUR', async ({ page }) => {
  await signIn(page, DEMO.client);
  await page.goto('/account/profile');
  const options = page.getByLabel('Валюта в кабинете и письмах').locator('..').locator('select option');
  await expect(options).toHaveCount(4); // автоматическая настройка и три валюты
  expect(await options.evaluateAll((nodes) => nodes.map((node) => (node as HTMLOptionElement).value)))
    .toEqual(['', 'TJS', 'USD', 'EUR']);
});
