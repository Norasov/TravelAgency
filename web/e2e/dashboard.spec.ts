import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEMO, loginResult } from './session';

async function getAs(request: APIRequestContext, email: string, path: string) {
  const { token } = await loginResult(request, email);
  return request.get(`/api/v1${path}`, { headers: { Authorization: `Bearer ${token}` } });
}

test('Б-5: сводка менеджера считает всю базу, а списки ограничены восемью строками', async ({ request }) => {
  const response = await getAs(request, DEMO.manager, '/dashboard/staff');
  expect(response.status()).toBe(200);
  const data = (await response.json()).data;
  expect(data.newBookingsToday).toBeGreaterThanOrEqual(0);
  expect(data.expiringToday).toBeGreaterThanOrEqual(data.expiringBookings.length);
  expect(data.departuresThisWeek).toBeGreaterThanOrEqual(data.departures.length);
  expect(data.expiringBookings.length).toBeLessThanOrEqual(8);
  expect(data.departures.length).toBeLessThanOrEqual(8);
  const debtors = (await (await getAs(request, DEMO.manager, '/reports/debtors')).json()).data;
  expect(data.debtors).toBe(debtors.length);
  expect(data.totalDebt).toBe(debtors.reduce((sum: number, row: { debt: number }) => sum + row.debt, 0));
});

test('Б-5: сводка партнёра открывает только его короткие списки', async ({ request }) => {
  const response = await getAs(request, DEMO.host, '/partners/me/dashboard');
  expect(response.status()).toBe(200);
  const data = (await response.json()).data;
  expect(data.upcomingTrips).toBeGreaterThanOrEqual(data.upcoming.length);
  expect(data.newBookings).toBeGreaterThanOrEqual(data.recent.length);
  expect(data.upcoming.length).toBeLessThanOrEqual(8);
  expect(data.recent.length).toBeLessThanOrEqual(8);
  expect(data.pendingPayoutAmount).toBeGreaterThanOrEqual(0);
});

test('Б-5: клиент не видит сводки сотрудников и партнёров', async ({ request }) => {
  expect((await getAs(request, DEMO.client, '/dashboard/staff')).status()).toBe(403);
  expect((await getAs(request, DEMO.client, '/partners/me/dashboard')).status()).toBe(403);
});

test('Б-5: ожидающий проверки партнёр не видит сводку бронирований', async ({ request }) => {
  expect((await getAs(request, DEMO.pendingPartner, '/partners/me/dashboard')).status()).toBe(403);
});
