import { expect, test } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

const TOUR = '40000000-0000-0000-0000-000000000001';
const A = 'https://images.example.com/a.jpg';
const B = 'https://images.example.com/b.jpg';
const C = 'https://images.example.com/c.jpg';

/** Наименьший настоящий JPEG 1×1. */
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

test('Б-2: API хранит галерею по порядку, первое фото становится главным', async ({ request }) => {
  const { token } = await loginResult(request, DEMO.manager);
  const headers = { Authorization: `Bearer ${token}`, 'Accept-Language': 'ru' };
  const original = (await (await request.get(`/api/v1/tours/${TOUR}`, { headers })).json()).data;
  const { id, photos, ...rest } = original;
  expect(id).toBe(TOUR);
  const put = (photoUrls: string[] | null) => request.put(`/api/v1/tours/${TOUR}`, { headers, data: { ...rest, photoUrls } });
  try {
    const r = await put([B, A, B, ' ']);
    expect(r.status(), await r.text()).toBe(200);
    const saved = (await (await request.get(`/api/v1/tours/${TOUR}`, { headers })).json()).data;
    expect(saved.photos).toEqual([B, A]);
    expect(saved.imageUrl).toBe(B);
    expect((await put(['javascript:alert(1)'])).status()).toBe(400);
  } finally {
    // Возвращаем демо-тур как был: одно главное фото.
    await put(photos?.length ? photos : original.imageUrl ? [original.imageUrl] : []);
  }
});

test('Б-2: редактор галереи — загрузка нескольких, порядок, удаление, главное', async ({ page }) => {
  await signIn(page, DEMO.manager);
  await page.goto(`/staff/tours/${TOUR}`);
  const thumbs = page.locator('li:has(img[alt^="Фото "])');
  await expect(thumbs.first()).toBeVisible();
  const before = await thumbs.count();

  await page.locator('input[type=file][multiple]').setInputFiles([
    { name: 'one.jpg', mimeType: 'image/jpeg', buffer: JPEG },
    { name: 'two.jpg', mimeType: 'image/jpeg', buffer: JPEG },
  ]);
  await expect(thumbs).toHaveCount(before + 2);

  await page.getByLabel('Ссылка на фото').fill(C);
  await page.getByRole('button', { name: 'Добавить', exact: true }).click();
  await expect(thumbs).toHaveCount(before + 3);

  // Последнее фото (ссылка) делаем первым: оно станет главным.
  for (let i = before + 3; i > 1; i--) await page.getByRole('button', { name: `Фото ${i} — раньше` }).click();
  await expect(thumbs.first().getByText('Главное')).toBeVisible();
  await page.getByRole('button', { name: 'Убрать фото 2' }).click();
  await expect(thumbs).toHaveCount(before + 2);

  let sent: Record<string, unknown> | undefined;
  await page.route(`**/api/v1/tours/${TOUR}`, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Тур изменён', data: { id: TOUR } } });
  });
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Тур изменён' })).toBeVisible();
  const urls = sent?.photoUrls as string[];
  expect(urls).toHaveLength(before + 2);
  expect(urls[0]).toBe(C);
  expect(sent?.imageUrl).toBe(C);
  expect(urls.slice(1).every((u) => /^\/uploads\/[0-9a-f]{32}-1600\.webp$/.test(u) || u.startsWith('http'))).toBe(true);
});

test('Б-2: страница тура показывает все фото галереи', async ({ page }) => {
  await page.route(/\/api\/v1\/tours\/[0-9a-f-]{36}$/, async (route) => {
    const json = await (await route.fetch()).json();
    await route.fulfill({ json: { ...json, data: { ...json.data, photos: [A, B, C, A + '?4', B + '?5', C + '?6'] } } });
  });
  await page.goto(`/tours/${TOUR}`);
  const gallery = page.getByRole('region', { name: 'Фото тура' });
  await expect(gallery.getByRole('button', { name: /Фото 6 из 6/ })).toBeVisible();
  await gallery.getByRole('button', { name: /Фото 2 из 6/ }).click();
  await expect(gallery.getByRole('button', { name: /Фото 2 из 6/ })).toHaveAttribute('aria-pressed', 'true');
});
