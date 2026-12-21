import { expect, test } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

test('сотрудник ищет все туры, клиент не получает служебный список', async ({ page }) => {
  const manager = await loginResult(page.request, DEMO.manager);
  const client = await loginResult(page.request, DEMO.client);
  const endpoint = '/api/v1/tours/staff?PageSize=100';
  expect((await page.request.get(endpoint)).status()).toBe(401);
  expect((await page.request.get(endpoint, { headers: { Authorization: `Bearer ${client.token}` } })).status()).toBe(403);
  const response = await page.request.get(endpoint, { headers: { Authorization: `Bearer ${manager.token}` } });
  expect(response.ok()).toBeTruthy();
  const result = await response.json() as { totalRecords: number; data: Array<{ id: string; title: string; isActive: boolean; moderationStatus: string }> };
  expect(result.totalRecords).toBeGreaterThan(0);
  const hidden = result.data.find((tour) => !tour.isActive || tour.moderationStatus !== 'Approved');
  expect(hidden).toBeDefined();
  const search = await page.request.get(`/api/v1/tours/staff?Search=${encodeURIComponent(hidden!.title)}&PageSize=20`,
    { headers: { Authorization: `Bearer ${manager.token}` } });
  expect(search.ok()).toBeTruthy();
  const found = await search.json() as { data: Array<{ id: string }> };
  expect(found.data.some((tour) => tour.id === hidden!.id)).toBeTruthy();

  await signIn(page, DEMO.manager);
  await page.goto(`/staff/tours?q=${encodeURIComponent(hidden!.title)}`);
  await expect(page.getByRole('link', { name: hidden!.title, exact: true })).toBeVisible();
  await expect(page.getByText('Показаны все туры, включая неактивные и ожидающие модерации.')).toBeVisible();
});

test('Б-14: редактор тура берёт английский текст и место встречи из ответа и не теряет их при сохранении', async ({ page }) => {
  const manager = await loginResult(page.request, DEMO.manager);
  const list = await (await page.request.get('/api/v1/tours/staff?PageSize=1', { headers: { Authorization: `Bearer ${manager.token}` } })).json() as { data: Array<{ id: string }> };
  const id = list.data[0].id;
  // Подмена делает сценарий независимым от того, перезапущен ли API с новыми полями; запись тоже подменена.
  await page.route(`**/api/v1/tours/${id}`, async (route) => {
    if (route.request().method() === 'PUT') return route.fulfill({ json: { success: true, code: 200, message: 'OK', data: {} } });
    const response = await route.fetch();
    const body = await response.json();
    body.data = { ...body.data, titleEn: 'Same title', descriptionEn: null, includedEn: null, meetingPoint: 'Парк Рудаки, 07:00' };
    return route.fulfill({ response, json: body });
  });
  let sent: Record<string, unknown> | undefined;
  page.on('request', (r) => { if (r.method() === 'PUT' && r.url().endsWith(`/tours/${id}`)) sent = r.postDataJSON(); });

  await signIn(page, DEMO.manager);
  await page.goto(`/staff/tours/${id}`);
  await expect(page.getByLabel('Место встречи')).toHaveValue('Парк Рудаки, 07:00');
  await page.getByRole('tab', { name: 'EN' }).click();
  const titleEn = page.locator('input[lang="en"]').first();
  await expect(titleEn).toHaveValue('Same title');
  await titleEn.fill('Same title 2');
  await page.getByRole('button', { name: 'Сохранить' }).first().click();
  await expect.poll(() => sent).toMatchObject({ titleEn: 'Same title 2', meetingPoint: 'Парк Рудаки, 07:00' });
});

test('Б-14: выбор тура в новой брони видит туры со второй страницы каталога', async ({ page }) => {
  const tour = (n: number) => ({ id: `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`, title: `Тур ${n}`, destinationName: 'Варзоб' });
  await page.route('**/api/v1/tours?*', (route) => {
    const url = new URL(route.request().url());
    const pageNumber = Number(url.searchParams.get('PageNumber'));
    const data = pageNumber === 1 ? Array.from({ length: 100 }, (_, i) => tour(i + 1)) : [tour(101)];
    return route.fulfill({ json: { success: true, code: 200, message: 'OK', data, pageNumber, pageSize: 100, totalRecords: 101, totalPages: 2 } });
  });
  await signIn(page, DEMO.manager);
  await page.goto('/staff/bookings/new');
  await page.locator('main ul li button').first().click();
  await expect(page.getByLabel('Тур').locator('option', { hasText: 'Тур 101' })).toHaveCount(1);
});
