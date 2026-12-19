import { expect, test } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

const STAY = '90000000-0000-0000-0000-000000000001';

test('Б-12: хозяин редактирует описание на трёх языках, публичный API не раскрывает контакты', async ({ page, request }) => {
  const { token } = await loginResult(request, DEMO.host);
  const headers = { Authorization: `Bearer ${token}` };
  const meResponse = await request.get('/api/v1/partners/me', { headers });
  expect(meResponse.status()).toBe(200);
  const original = (await meResponse.json()).data;
  const restore = {
    companyName: original.companyName, phone: original.phone, destinationId: original.destinationId,
    payoutDetails: original.payoutDetails, avatarUrl: original.avatarUrl,
    aboutRu: original.aboutRu, aboutTg: original.aboutTg, aboutEn: original.aboutEn,
  };
  const text = `Профиль ${Date.now()}`;

  try {
    await signIn(page, DEMO.host);
    await page.goto('/partner/profile');
    await page.getByRole('textbox', { name: 'О себе — русский' }).fill(`${text} ru`);
    await page.getByRole('textbox', { name: 'О себе — тоҷикӣ' }).fill(`${text} tg`);
    await page.getByRole('textbox', { name: 'О себе — English' }).fill(`${text} en`);
    const saved = page.waitForResponse((r) => r.url().includes('/api/v1/partners/me') && r.request().method() === 'PUT');
    await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
    expect((await saved).status()).toBe(200);

    const publicResponse = await request.get(`/api/v1/partners/${original.id}/public`);
    expect(publicResponse.status()).toBe(200);
    const profile = (await publicResponse.json()).data;
    expect(profile.aboutRu).toBe(`${text} ru`);
    expect(profile.guesthouses.some((g: { id: string }) => g.id === STAY)).toBe(true);
    for (const key of ['phone', 'email', 'payoutDetails', 'commissionPercent', 'userId']) expect(profile).not.toHaveProperty(key);

    await page.goto(`/stays/${STAY}`);
    await page.locator(`a[href="/partners/${original.id}"]`).click();
    await expect(page).toHaveURL(new RegExp(`/partners/${original.id}$`));
    await expect(page.getByText(`${text} ru`)).toBeVisible();
    await page.getByRole('button', { name: /Язык сайта/ }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();
    await expect(page.getByText(`${text} en`)).toBeVisible();
    await page.getByRole('button', { name: /Site language/ }).click();
    await page.getByRole('menuitemradio', { name: 'Тоҷикӣ' }).click();
    await expect(page.getByText(`${text} tg`)).toBeVisible();
  } finally {
    expect((await request.put('/api/v1/partners/me', { headers, data: restore })).status()).toBe(200);
  }
});

test('Б-12: анкета партнёра на рассмотрении не публикуется', async ({ request }) => {
  const { token } = await loginResult(request, DEMO.pendingPartner);
  const me = (await (await request.get('/api/v1/partners/me', { headers: { Authorization: `Bearer ${token}` } })).json()).data;
  expect((await request.get(`/api/v1/partners/${me.id}/public`)).status()).toBe(404);
});
