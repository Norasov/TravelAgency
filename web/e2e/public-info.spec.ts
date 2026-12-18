import path from 'node:path';
import { expect, test } from '@playwright/test';

const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');

test('Э-1.12: контакты берутся из API, страницы работают на трёх языках', async ({ page }, info) => {
  await page.route('**/api/v1/settings/public', (route) => route.fulfill({
    json: {
      success: true,
      code: 200,
      message: 'OK',
      data: { phone: '+992 900 000 000', whatsApp: '+992 900 000 001', telegram: 'travelagency_test', email: 'hello@example.test', address: 'Тестовый адрес', workingHours: '09:00–18:00' },
      errors: [],
    },
  }));
  await page.goto('/about');
  await expect(page.getByRole('heading', { name: 'О нас и контакты' })).toBeVisible();
  await expect(page.locator('a[href="tel:+992900000000"]')).toBeVisible();
  await expect(page.locator('a[href="https://wa.me/992900000001"]')).toBeVisible();
  await expect(page.getByText('Тестовый адрес').first()).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS, `b6-about-${info.project.name}.png`), fullPage: true });

  await page.goto('/terms');
  await expect(page.getByRole('heading', { name: 'Бронирование и отмена' })).toBeVisible();
  await page.screenshot({ path: path.join(SHOTS, `b6-terms-${info.project.name}.png`), fullPage: true });
  await page.getByRole('button', { name: /Язык сайта/ }).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Booking and cancellation' })).toBeVisible();
  await page.getByRole('button', { name: /Site language/ }).click();
  await page.getByRole('menuitemradio', { name: 'Тоҷикӣ' }).click();
  await expect(page.getByRole('heading', { name: 'Брон ва бекоркунӣ' })).toBeVisible();
});

test('Э-1.12: без настроенных контактов не показывает вымышленные ссылки', async ({ page }) => {
  await page.route('**/api/v1/settings/public', (route) => route.fulfill({
    json: { success: true, code: 200, message: 'OK', data: { phone: null, whatsApp: null, telegram: null, email: null, address: null, workingHours: null }, errors: [] },
  }));
  await page.goto('/about');
  await expect(page.getByText('Контактные данные агентства ещё не опубликованы.')).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(page.locator('a[href^="https://wa.me/"]')).toHaveCount(0);
});
