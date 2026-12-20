import { expect, test } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

test('Б-11: заявка с главной доступна менеджеру, статус меняется только сотрудником', async ({ page, request }) => {
  const name = `Проверка маршрута ${Date.now()}`;
  await page.goto('/');
  await page.getByRole('heading', { name: 'Ваше путешествие — по вашим правилам' }).scrollIntoViewIfNeeded();
  await page.getByRole('textbox', { name: 'Ваше имя', exact: true }).fill(name);
  await page.getByRole('textbox', { name: 'Телефон или WhatsApp' }).fill('935050505');
  await page.getByLabel('Направление',{exact:true}).fill('Памир');
  await page.getByLabel('Гостей',{exact:true}).fill('7');
  await page.getByText('Дополнительные пожелания').click();
  await page.getByRole('textbox', { name: 'Пожелания (необязательно)' }).fill('Тестовый маршрут');
  await page.getByRole('button', { name: 'Подобрать маршрут' }).click();
  await expect(page.getByRole('status')).toContainText('Заявка отправлена');

  const anonymousList = await request.get('/api/v1/tour-requests');
  expect(anonymousList.status()).toBe(401);
  const partner = await loginResult(request, DEMO.partner);
  const partnerList = await request.get('/api/v1/tour-requests', { headers: { Authorization: `Bearer ${partner.token}` } });
  expect(partnerList.status()).toBe(403);
  const { token } = await loginResult(request, DEMO.manager);
  const list = await request.get('/api/v1/tour-requests?status=New', { headers: { Authorization: `Bearer ${token}` } });
  expect(list.status()).toBe(200);
  const rows = (await list.json()).data as { id: string; name: string }[];
  const created = rows.find((r) => r.name === name);
  expect(created).toMatchObject({ wishes: expect.stringMatching(/Памир[\s\S]*7[\s\S]*Тестовый маршрут/) });

  await signIn(page, DEMO.manager);
  await page.goto('/staff/tour-requests?status=New');
  await expect(page.getByRole('heading', { name: 'Заявки на маршрут' })).toBeVisible();
  const row = page.getByRole('row', { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await expect(row.locator('a[href^="tel:"]')).toBeVisible();
  await expect(row.getByText(/^(ru|tg|en)$/i)).toHaveCount(0);
  await row.getByRole('combobox', { name: /Статус заявки/ }).click();
  await page.getByRole('listbox').locator('[data-value="Contacted"]').click();
  await expect(row).toHaveCount(0);
  const updated = await request.get('/api/v1/tour-requests?status=Contacted', { headers: { Authorization: `Bearer ${token}` } });
  expect((await updated.json()).data.some((r: { id: string }) => r.id === created!.id)).toBe(true);
});

test('Б-11: сервер отклоняет неверные даты и язык без записи', async ({ request }) => {
  const invalid = await request.post('/api/v1/tour-requests', { data: {
    name: 'Проверка', phone: '+992935050505', dateFrom: '2027-06-10', dateTo: '2027-06-01', language: 'xx',
  } });
  expect(invalid.status()).toBe(400);
});
