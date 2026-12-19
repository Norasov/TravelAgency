import { expect, test } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

test('сотрудник видит срок предоплаты и точные ID состава брони', async ({ page }) => {
  const { token } = await loginResult(page.request, DEMO.manager);
  const headers = { Authorization: `Bearer ${token}` };
  const listResponse = await page.request.get('/api/v1/bookings?PageSize=100', { headers });
  expect(listResponse.ok()).toBeTruthy();
  const list = (await listResponse.json()).data as Array<{ id: string; status: string; expiresAt: string; prepaymentAmount: number }>;
  expect(list.length).toBeGreaterThan(0);
  const fresh = list.find((b) => b.status === 'New');
  expect(fresh).toBeDefined();
  expect(fresh?.expiresAt).toBeTruthy();
  expect(fresh?.prepaymentAmount).toBeGreaterThan(0);

  const detailResponse = await page.request.get(`/api/v1/bookings/${fresh!.id}`, { headers });
  expect(detailResponse.ok()).toBeTruthy();
  const detail = (await detailResponse.json()).data as Record<string, unknown>;
  expect(detail).toHaveProperty('roomTypeId');
  expect(detail).toHaveProperty('mealPlanId');

  await signIn(page, DEMO.manager);
  await page.goto('/staff/bookings?status=New');
  await expect(page.getByText(/Предоплата .*до /).first()).toBeVisible();
});

test('выезд отдаёт общее число мест, отчёт загрузки содержит ID тура', async ({ page }) => {
  const { token } = await loginResult(page.request, DEMO.manager);
  const headers = { Authorization: `Bearer ${token}` };
  const occupancyResponse = await page.request.get('/api/v1/reports/occupancy?Days=365', { headers });
  expect(occupancyResponse.ok()).toBeTruthy();
  const occupancy = (await occupancyResponse.json()).data as Array<{ tourId: string; departureId: string }>;
  expect(occupancy.length).toBeGreaterThan(0);
  expect(occupancy[0].tourId).toBeTruthy();
  const departuresResponse = await page.request.get(`/api/v1/tours/${occupancy[0].tourId}/departures`, { headers });
  expect(departuresResponse.ok()).toBeTruthy();
  const departures = (await departuresResponse.json()).data as Array<{ id: string; totalSeats: number }>;
  const departure = departures.find((d) => d.id === occupancy[0].departureId);
  expect(departure?.totalSeats).toBeGreaterThan(0);
});
