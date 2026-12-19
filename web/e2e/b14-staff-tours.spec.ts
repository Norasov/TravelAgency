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
