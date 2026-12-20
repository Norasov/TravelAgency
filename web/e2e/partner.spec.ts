import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

/**
 * Этап Ф-7: кабинет партнёра. Чтение — из демо-базы (гид partner@, хозяин домов gh1@, заявка на проверке gh3@),
 * запись (тур, комната, закрытие дат, профиль) подменяется в браузере.
 */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const KARAKUL = '90000000-0000-0000-0000-000000000004';
const shot = (page: Page, name: string, project: string) =>
  page.screenshot({ path: path.join(SHOTS, `f7-${name}-${project.replace('chrome-', '')}.png`), fullPage: true });

async function api<T>(request: APIRequestContext, email: string, url: string): Promise<T> {
  const { token } = await loginResult(request, email);
  return (await (await request.get(`/api/v1${url}`, { headers: { Authorization: `Bearer ${token}` } })).json()).data as T;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('главная хозяина: статус, счётчики, ближайшие заезды и новые брони', async ({ page }, info) => {
  await signIn(page, DEMO.host);
  const dashboard = page.waitForResponse((r) => r.url().includes('/api/v1/partners/me/dashboard'));
  await page.goto('/partner');
  expect((await dashboard).status()).toBe(200);
  await expect(page.getByTestId('partner-status')).toContainText('Партнёр одобрен', { timeout: 15_000 });
  await expect(page.getByTestId('counter')).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Ближайшие заезды и выезды' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Кабинет партнёра' });
  await expect(nav.getByRole('link', { name: 'Профиль' })).toBeVisible();
  await shot(page, 'home', info.project.name);
});

test('заявка на проверке: полоса статуса, разделы объясняют, что откроются после одобрения', async ({ page }) => {
  await signIn(page, DEMO.pendingPartner);
  await page.goto('/partner');
  await expect(page.getByTestId('partner-status')).toContainText('Заявка на проверке');
  await expect(page.getByText('Этот раздел откроется после одобрения заявки')).toBeVisible();
  await page.goto('/partner/stays');
  await expect(page.getByText('Мургаб Хаус')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Новый дом' })).toHaveCount(0);
});

test('туры гида: статус проверки в списке, редактор с местом встречи из API и выездами', async ({ page }, info) => {
  const tours = await api<Array<{ id: string; title: string; meetingPoint: string; moderationStatus: string }>>(page.request, DEMO.partner, '/partners/me/tours');
  const pending = tours.find((x) => x.moderationStatus === 'Pending')!;
  await signIn(page, DEMO.partner);
  await page.goto('/partner/tours');
  const row = page.locator('tbody tr').filter({ hasText: pending.title });
  await expect(row).toContainText('На проверке');
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/partner/tours/${pending.id}$`));
  await expect(page.getByText('Тур на проверке')).toBeVisible();
  await expect(page.getByLabel('Место встречи')).toHaveValue(pending.meetingPoint);
  // Направления партнёра — только по Таджикистану.
  await expect(page.getByRole('combobox', { name: 'Направление' }).locator('..').locator('select option', { hasText: 'Турция' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Выезды' }).getByRole('columnheader', { name: 'Свободно мест' })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'tour', info.project.name);

  let sent: Record<string, unknown> | null = null;
  await page.route(`**/api/v1/tours/${pending.id}`, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Тур изменён', data: { id: pending.id } } });
  });
  await page.getByLabel('Минимальная группа').fill('6');
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Тур изменён' })).toBeVisible();
  expect(sent).toMatchObject({ minParticipants: 6, meetingPoint: pending.meetingPoint });
});

test('дом хозяина: комнаты с ценами, новая комната проверяется до отправки', async ({ page }, info) => {
  await signIn(page, DEMO.host);
  await page.goto('/partner/stays');
  await page.locator('tbody tr').filter({ hasText: 'Каракуль Хаус' }).getByRole('link', { name: 'Каракуль Хаус' }).click();
  await expect(page).toHaveURL(new RegExp(`/partner/stays/${KARAKUL}$`));
  await expect(page.getByLabel('Название дома')).toHaveValue('Каракуль Хаус');
  await expect(page.getByRole('combobox', { name: 'Направление' }).locator('..').locator('select option:checked')).toHaveText('Мургаб');
  const rooms = page.getByRole('region', { name: 'Комнаты и цены' });
  await expect(rooms.locator('tbody tr')).toHaveCount(2);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'stay', info.project.name);

  await page.getByRole('button', { name: 'Добавить комнату' }).click();
  const dialog = page.getByRole('dialog', { name: 'Добавить комнату' });
  await dialog.getByLabel('Мест в комнате').fill('12');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog.getByText('Заполните поле')).toBeVisible();
  await expect(dialog.getByText('Мест — от 1 до 10')).toBeVisible();
  let sent: Record<string, unknown> | null = null;
  await page.route(`**/api/v1/guesthouses/${KARAKUL}/rooms`, async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Комната добавлена', data: {} } });
  });
  await dialog.getByLabel('Комната', { exact: true }).fill('Семейная');
  await dialog.getByLabel('Мест в комнате').fill('4');
  await dialog.getByLabel('Цена за ночь, сомони').fill('600');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Комната добавлена' })).toBeVisible();
  expect(sent).toMatchObject({ name: 'Семейная', capacity: 4, quantity: 1, pricePerNight: 600, isActive: true });
});

test('хозяин задаёт высоту дома: диапазон проверяется до отправки', async ({ page }) => {
  await signIn(page, DEMO.host);
  await page.goto(`/partner/stays/${KARAKUL}`);
  const altitude = page.getByLabel('Высота над уровнем моря, м');
  await altitude.fill('9001');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).first().click();
  await expect(page.getByText('Укажите целое число от 0 до 9000')).toBeVisible();
  let sent: Record<string, unknown> | null = null;
  await page.route(`**/api/v1/guesthouses/${KARAKUL}`, async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Гостевой дом изменён', data: {} } });
  });
  await altitude.fill('4050');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Гостевой дом изменён' })).toBeVisible();
  expect(sent).toMatchObject({ altitudeMeters: 4050 });
});

test('календарь: ночи с бронями мешают закрыть даты, свободные закрываются', async ({ page }, info) => {
  // Ищем ночь, где комната занята полностью: демо-брони стоят на разных датах в разных базах.
  const today = new Date().toISOString().slice(0, 10);
  const calendar = await api<Array<{ roomId: string; roomName: string; quantity: number; days: Array<{ date: string; booked: number; free: number }> }>>(
    page.request,
    DEMO.host,
    `/guesthouses/${KARAKUL}/calendar?from=${today}&to=${new Date(Date.now() + 119 * 86_400_000).toISOString().slice(0, 10)}`,
  );
  const full = calendar.flatMap((r) => r.days.filter((d) => d.date > today && d.booked > 0 && d.booked >= r.quantity).map((d) => ({ room: r, date: d.date })))[0];
  test.skip(!full, 'в демо-базе нет полностью занятой ночи в ближайшие 120 дней');
  const other = calendar.find((r) => r.roomId !== full.room.roomId)!;

  await signIn(page, DEMO.host);
  await page.goto(`/partner/stays/${KARAKUL}/calendar?from=${full.date}`);
  const cellOf = (room: string, index: number) => page.locator('tbody tr').filter({ has: page.getByRole('rowheader', { name: new RegExp(room) }) }).getByRole('button').nth(index);
  await cellOf(full.room.roomName, 0).click();
  await expect(page.getByTestId('calendar-blockers')).toContainText(`занято ${full.room.quantity} из ${full.room.quantity}`);
  await expect(page.getByRole('button', { name: 'Закрыть даты' })).toBeDisabled();

  await cellOf(other.roomName, 3).click();
  await cellOf(other.roomName, 5).click();
  await expect(page.getByText('3 ночи')).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'calendar', info.project.name);
  let sent: Record<string, unknown> | null = null;
  await page.route(`**/api/v1/rooms/${other.roomId}/blocked-dates`, async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Даты закрыты', data: {} } });
  });
  await page.getByLabel(/Сколько комнат закрыть/).fill('1');
  await page.getByRole('button', { name: 'Закрыть даты' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Даты закрыты' })).toBeVisible();
  expect(sent).toMatchObject({ blockedCount: 1 });
  expect((sent as unknown as { to: string }).to > (sent as unknown as { from: string }).from).toBe(true);
});

test('брони хозяина: телефон клиента с кнопкой звонка, фильтр в адресе; выплаты по месяцам', async ({ page }, info) => {
  await signIn(page, DEMO.host);
  await page.goto('/partner/bookings?kind=Guesthouse');
  await expect(page.getByRole('combobox', { name: 'Что' }).locator('..').locator('select')).toHaveValue('Guesthouse');
  const first = page.locator('tbody tr').first();
  await expect(first).toContainText('GH-');
  await expect(first.getByRole('link', { name: /^Позвонить/ })).toHaveAttribute('href', /^tel:\+992\d+$/);
  await shot(page, 'bookings', info.project.name);

  await page.goto('/partner/payouts');
  await expect(page.locator('tbody tr').first()).toContainText('Переведена');
  await shot(page, 'payouts', info.project.name);
});

test('профиль партнёра: реквизиты сохраняются, статус и комиссию меняет администратор', async ({ page }, info) => {
  await signIn(page, DEMO.host);
  await page.goto('/partner/profile');
  await expect(page.getByText('Статус и комиссию меняет администратор агентства.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Сохранить', exact: true })).toBeDisabled();
  await shot(page, 'profile', info.project.name);
  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/v1/partners/me', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Профиль сохранён', data: {} } });
  });
  await page.getByLabel('Реквизиты для выплат').fill('Амонатбонк, счёт 2020 0000 0000');
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Профиль сохранён' })).toBeVisible();
  expect(sent).toMatchObject({ payoutDetails: 'Амонатбонк, счёт 2020 0000 0000' });
});

test('профиль партнёра: контактное лицо сохраняется через свой аккаунт', async ({ page }) => {
  await signIn(page, DEMO.host);
  let sent: Record<string, unknown> = {};
  await page.route('**/api/v1/auth/me', async (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Профиль сохранён', data: {} } });
  });
  await page.goto('/partner/profile');
  await page.getByLabel('Контактное лицо').fill('Новое контактное лицо');
  await page.getByRole('button', { name: 'Сохранить контакт' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Сохранено' })).toBeVisible();
  expect(sent).toMatchObject({ fullName: 'Новое контактное лицо' });
});
