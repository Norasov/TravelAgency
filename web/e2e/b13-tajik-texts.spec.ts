import { expect, test } from '@playwright/test';
import { DEMO, signIn } from './session';

const TOUR = '40000000-0000-0000-0000-000000000001';
const STAY = '90000000-0000-0000-0000-000000000004';

test('сотрудник сохраняет таджикские поля тура', async ({ page }) => {
  await signIn(page, DEMO.manager);
  await page.goto(`/staff/tours/${TOUR}`);
  await page.getByRole('tab', { name: 'TJ' }).click();
  await page.getByLabel('Название', { exact: true }).fill('Сафари тоҷикӣ');
  await page.getByRole('textbox', { name: 'Описание', exact: true }).fill('Тавсифи санҷишӣ');
  await page.getByLabel('Что входит').fill('Роҳбалад');

  let sent: Record<string, unknown> | undefined;
  await page.route(`**/api/v1/tours/${TOUR}`, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Тур изменён', data: { id: TOUR } } });
  });
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Тур изменён' })).toBeVisible();
  expect(sent).toMatchObject({ titleTg: 'Сафари тоҷикӣ', descriptionTg: 'Тавсифи санҷишӣ', includedTg: 'Роҳбалад' });
});

test('хозяин сохраняет таджикские поля дома и комнаты', async ({ page }) => {
  await signIn(page, DEMO.host);
  await page.goto(`/partner/stays/${STAY}`);
  await page.getByRole('tab', { name: 'TJ' }).click();
  await page.getByLabel('Название дома').fill('Хонаи Каракӯл');
  await page.getByRole('textbox', { name: 'Описание', exact: true }).fill('Тавсифи хона');

  let house: Record<string, unknown> | undefined;
  await page.route(`**/api/v1/guesthouses/${STAY}`, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    house = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Гостевой дом изменён', data: { id: STAY } } });
  });
  await page.getByRole('button', { name: 'Сохранить', exact: true }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Гостевой дом изменён' })).toBeVisible();
  expect(house).toMatchObject({ nameTg: 'Хонаи Каракӯл', descriptionTg: 'Тавсифи хона' });

  await page.getByRole('button', { name: 'Добавить комнату' }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить комнату' });
  await dialog.getByLabel('Комната', { exact: true }).fill('Двухместная');
  await dialog.getByLabel('Название по-таджикски').fill('Ҳуҷраи дуҷоя');
  await dialog.getByLabel('Цена за ночь, сомони').fill('600');
  let room: Record<string, unknown> | undefined;
  await page.route(`**/api/v1/guesthouses/${STAY}/rooms`, async (route) => {
    room = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Комната добавлена', data: {} } });
  });
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Комната добавлена' })).toBeVisible();
  expect(room).toMatchObject({ nameTg: 'Ҳуҷраи дуҷоя' });
});
