import { expect, test, type APIRequestContext } from '@playwright/test';
import { DEMO, loginResult } from './session';

async function allPages<T>(request: APIRequestContext, path: string, headers?: Record<string, string>, size = 100): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page += 1) {
    const separator = path.includes('?') ? '&' : '?';
    const response = await request.get(`/api/v1${path}${separator}PageSize=${size}&PageNumber=${page}`, { headers });
    expect(response.status()).toBe(200);
    const body = await response.json();
    rows.push(...body.data);
    if (page >= body.totalPages) break;
  }
  return rows;
}

test('Б-7: популярность считается до пагинации по всем действующим броням', async ({ request }) => {
  const { token } = await loginResult(request, DEMO.manager);
  const headers = { Authorization: `Bearer ${token}` };
  const tours = await allPages<{ id: string; title: string }>(request, '/tours?SortBy=popularity', undefined, 2);
  const stays = await allPages<{ id: string; name: string }>(request, '/guesthouses?SortBy=popularity', undefined, 2);
  expect(new Set(tours.map((x) => x.id)).size).toBe(tours.length);
  expect(new Set(stays.map((x) => x.id)).size).toBe(stays.length);

  const counts = (rows: { status: string; name: string }[]) => rows.reduce((map, row) => {
    if (row.status !== 'Cancelled' && row.status !== 'Expired') map.set(row.name, (map.get(row.name) ?? 0) + 1);
    return map;
  }, new Map<string, number>());
  const bookings = await allPages<{ status: string; tourTitle: string }>(request, '/bookings', headers);
  const stayBookings = await allPages<{ status: string; guesthouseName: string }>(request, '/guesthouse-bookings', headers);
  const tourCounts = counts(bookings.map((b) => ({ status: b.status, name: b.tourTitle })));
  const stayCounts = counts(stayBookings.map((b) => ({ status: b.status, name: b.guesthouseName })));
  expect(tours.map((t) => tourCounts.get(t.title) ?? 0)).toEqual([...tours].map((t) => tourCounts.get(t.title) ?? 0).sort((a, b) => b - a));
  expect(stays.map((s) => stayCounts.get(s.name) ?? 0)).toEqual([...stays].map((s) => stayCounts.get(s.name) ?? 0).sort((a, b) => b - a));
});

test('Б-7: выбор сортировки туров и домов сохраняется в адресе', async ({ page }) => {
  await page.goto('/tours');
  await page.getByLabel('Порядок').click();
  await page.getByRole('listbox').locator('[data-value="popularity"]').click();
  await expect(page).toHaveURL(/sort=popularity/);
  await page.reload();
  await expect(page.getByLabel('Порядок').locator('..').locator('select')).toHaveValue('popularity');

  await page.goto('/stays');
  await page.getByLabel('Порядок').click();
  await page.getByRole('listbox').locator('[data-value="popularity"]').click();
  await expect(page).toHaveURL(/sort=popularity/);
  await page.reload();
  await expect(page.getByLabel('Порядок').locator('..').locator('select')).toHaveValue('popularity');
  await page.getByLabel('Порядок').click();
  await page.getByRole('listbox').locator('[data-value="date"]').click();
  await expect(page).toHaveURL(/sort=date/);
});
