import { expect, test } from '@playwright/test';
import { DEMO, loginResult } from './session';

const TOUR = '40000000-0000-0000-0000-000000000001';
const STAY = '90000000-0000-0000-0000-000000000001';

test('Б-9: Прокси отдаёт HTML Open Graph для опубликованных тура и дома', async ({ request, page }) => {
  for (const path of [`/share/tours/${TOUR}`, `/share/stays/${STAY}`]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    const html = await response.text();
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain(`property="og:url" content="${new URL(response.url()).origin}${path}"`);
    const description = await page.evaluate((raw) => new DOMParser().parseFromString(raw, 'text/html').querySelector('meta[property="og:description"]')?.getAttribute('content'), html);
    expect(description).toContain('сомони');
  }
  await page.goto(`/tours/${TOUR}`);
  await page.getByRole('button', { name: 'Поделиться' }).click();
  await expect(page.getByRole('menu', { name: 'Поделиться' }).getByRole('menuitem', { name: 'WhatsApp' })).toHaveAttribute('href', /share%2Ftours%2F/);
  await expect(page.getByRole('menuitem', { name: 'Скопировать ссылку' })).toBeVisible();
  await page.goto(`/stays/${STAY}`);
  await page.getByRole('button', { name: 'Поделиться' }).click();
  await expect(page.getByRole('menu', { name: 'Поделиться' }).getByRole('menuitem', { name: 'Telegram' })).toHaveAttribute('href', /share%2Fstays%2F/);
  await page.goto(`/share/tours/${TOUR}`);
  await expect(page).toHaveURL(new RegExp(`/tours/${TOUR}$`));
});

test('Б-9: HTML экранирует заголовок и не публикует неактивный тур', async ({ request }) => {
  const { token } = await loginResult(request, DEMO.manager);
  const headers = { Authorization: `Bearer ${token}` };
  const source = (await (await request.get(`/api/v1/tours/${TOUR}`, { headers })).json()).data;
  const input = {
    title: `Тест <script>alert(1)</script> ${Date.now()}`,
    destinationId: source.destinationId, hotelId: source.hotelId,
    tourType: source.tourType, nights: source.nights,
    basePrice: source.basePrice, basePriceCurrency: source.basePriceCurrency,
    description: '<img src=x onerror=alert(1)>', isActive: true,
  };
  const created = await request.post('/api/v1/tours', { headers, data: input });
  expect(created.status()).toBe(201);
  const id = (await created.json()).data.id;
  try {
    const preview = await request.get(`/share/tours/${id}`);
    expect(preview.status()).toBe(200);
    const html = await preview.text();
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img');
    expect(html).not.toContain('<script>');
    const hidden = await request.put(`/api/v1/tours/${id}`, { headers, data: { ...input, isActive: false } });
    expect(hidden.status()).toBe(200);
    expect((await request.get(`/share/tours/${id}`)).status()).toBe(404);
  } finally {
    expect((await request.delete(`/api/v1/tours/${id}`, { headers })).status()).toBe(200);
  }
});
