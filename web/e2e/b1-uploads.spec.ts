import { expect, test } from '@playwright/test';
import { DEMO, signIn } from './session';

const TOUR = '40000000-0000-0000-0000-000000000001';

/** Наименьший настоящий JPEG 1×1 — сервер его читает и делает WebP. */
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64',
);

test('Б-1: менеджер загружает фото тура с компьютера, превью берётся с сервера', async ({ page }) => {
  await signIn(page, DEMO.manager);
  await page.goto(`/staff/tours/${TOUR}`);
  const link = page.getByLabel('Ссылка на фото');
  await expect(link).toBeVisible();

  // Неподходящий файл отклоняется ещё в браузере.
  await page.locator('input[type=file]').setInputFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') });
  await expect(page.getByText('Подходят только JPEG, PNG, WebP и HEIC.')).toBeVisible();

  const upload = page.waitForResponse((r) => r.url().endsWith('/api/v1/uploads') && r.request().method() === 'POST');
  await page.locator('input[type=file]').setInputFiles({ name: 'pamir.jpg', mimeType: 'image/jpeg', buffer: JPEG });
  expect((await upload).status()).toBe(201);
  await expect(link).toHaveValue(/^\/uploads\/[0-9a-f]{32}-1600\.webp$/);
  const url = await link.inputValue();
  const file = await page.request.get(url);
  expect(file.headers()['content-type']).toBe('image/webp');
  expect((await page.request.get(url.replace('-1600', '-400'))).ok()).toBe(true);

  let sent: Record<string, unknown> | undefined;
  await page.route(`**/api/v1/tours/${TOUR}`, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Тур изменён', data: { id: TOUR } } });
  });
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Тур изменён' })).toBeVisible();
  expect(sent).toMatchObject({ imageUrl: url });
});

test('Б-1: гость не может загружать фото', async ({ request }) => {
  const r = await request.post('/api/v1/uploads', { multipart: { file: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: JPEG } } });
  expect(r.status()).toBe(401);
});
