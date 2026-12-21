import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

/**
 * Этап Ф-6: панель менеджера. Чтение — из демо-базы, запись (оплата, клиент, бронь, отмена выезда) подменяется в браузере.
 */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const ANTALYA = '40000000-0000-0000-0000-000000000001';
const MARCH_DEPARTURE = '50000000-0000-0000-0000-000000000001';
const shot = (page: Page, name: string, project: string) =>
  page.screenshot({ path: path.join(SHOTS, `f6-${name}-${project.replace('chrome-', '')}.png`), fullPage: true });

async function api<T>(request: APIRequestContext, url: string): Promise<T> {
  const { token } = await loginResult(request, DEMO.manager);
  return (await (await request.get(`/api/v1${url}`, { headers: { Authorization: `Bearer ${token}` } })).json()).data as T;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signIn(page, DEMO.manager);
});

test('рабочий стол: четыре счётчика ведут в отфильтрованные списки', async ({ page, request }, info) => {
  const debtors = await api<unknown[]>(request, '/reports/debtors');
  const dashboard = page.waitForResponse((r) => r.url().includes('/api/v1/dashboard/staff'));
  await page.goto('/staff');
  expect((await dashboard).status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/рабочий стол/i);
  const counters = page.getByTestId('counter');
  await expect(counters).toHaveCount(4);
  await expect(page.getByRole('main').getByRole('link', { name: 'Брони туров', exact: true })).toHaveCount(2);
  await expect(page.getByRole('main').getByRole('link', { name: 'Брони домов', exact: true })).toHaveCount(2);
  await expect(counters.nth(3)).toHaveText(String(debtors.length));
  await shot(page, 'desk', info.project.name);
  await page.getByRole('link', { name: /Должники/ }).first().click();
  await expect(page).toHaveURL(/\/staff\/debtors$/);
  // Администрирование менеджеру не показывается — только администратору.
  await expect(page.getByRole('navigation', { name: 'Панель сотрудника' }).getByRole('link', { name: 'Администрирование' })).toHaveCount(0);
});

test('брони: список и карточка рядом, оплата с остатком по умолчанию, предупреждение о несохранённой форме', async ({ page }, info) => {
  await page.goto('/staff/bookings?status=Confirmed');
  await expect(page.getByRole('combobox', { name: 'Статус' }).locator('..').locator('select')).toHaveValue('Confirmed');
  const rows = page.locator('tbody tr');
  await expect(rows.first()).toContainText('Подтверждена');
  await rows.first().click();
  await expect(page).toHaveURL(/\/staff\/bookings\/[0-9a-f-]{36}\?status=Confirmed/);
  const amount = page.getByLabel('Сумма, сомони');
  await expect(amount).not.toHaveValue('');
  const debt = Number(await amount.inputValue());
  expect(debt).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: /^Внести / })).toBeEnabled();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'bookings', info.project.name);

  // Начатая форма: уход на другую бронь спрашивает подтверждение.
  await page.getByLabel('Комментарий к оплате').fill('Наличными в офисе');
  await rows.nth(1).click();
  await expect(page.getByRole('dialog', { name: 'Уйти без сохранения?' })).toBeVisible();
  await page.getByRole('button', { name: 'Остаться' }).click();
  await expect(page.getByLabel('Комментарий к оплате')).toHaveValue('Наличными в офисе');

  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/v1/bookings/*/payments', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Оплата внесена', data: {} } });
  });
  await page.getByRole('button', { name: /^Внести / }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Оплата внесена' })).toBeVisible();
  expect(sent).toMatchObject({ amount: debt, method: 'Cash', comment: 'Наличными в офисе' });
});

test('клиенты: поиск во время набора, «/» ставит курсор в поиск, карточка с бронями', async ({ page }, info) => {
  await page.goto('/staff/clients');
  const search = page.getByRole('searchbox', { name: 'Поиск клиента' });
  // Страница грузится лениво: «/» имеет смысл, когда поиск уже на месте.
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await page.getByRole('heading', { level: 1 }).click();
  await page.keyboard.press('/');
  await expect(search).toBeFocused();
  await search.fill('Абдулло');
  await expect(page).toHaveURL(/q=%D0%90%D0%B1%D0%B4%D1%83%D0%BB%D0%BB%D0%BE/);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await shot(page, 'clients', info.project.name);
  await page.locator('tbody tr').first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Абдуллоева');
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/992\d+$/);
  await expect(page.getByRole('link', { name: 'Новая бронь для клиента' })).toHaveAttribute('href', /\/staff\/bookings\/new\?client=/);
  await shot(page, 'client', info.project.name);
});

test('новый клиент: обязательные поля, после создания — его карточка', async ({ page }) => {
  await page.goto('/staff/clients');
  await page.getByRole('button', { name: 'Новый клиент' }).click();
  const dialog = page.getByRole('dialog', { name: 'Новый клиент' });
  await dialog.getByRole('button', { name: 'Создать клиента' }).click();
  await expect(dialog.getByText('Заполните поле')).toHaveCount(4);
  const created = '99999999-0000-0000-0000-000000000031';
  await page.route('**/api/v1/clients', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Клиент создан', data: { id: created } } })
      : route.fallback(),
  );
  await page.route(`**/api/v1/clients/${created}`, (route) =>
    route.fulfill({ json: { success: true, data: { id: created, lastName: 'Каримов', firstName: 'Азиз', birthDate: '1990-05-01', phone: '+992 90 000 0000', totalPurchases: 0, completedTrips: 0, bookings: [] } } }),
  );
  await dialog.getByLabel('Фамилия').fill('Каримов');
  await dialog.getByLabel('Имя', { exact: true }).fill('Азиз');
  await dialog.getByLabel('Дата рождения').fill('1990-05-01');
  await dialog.getByLabel('Телефон').fill('+992 90 000 0000');
  await dialog.getByRole('button', { name: 'Создать клиента' }).click();
  await expect(page).toHaveURL(new RegExp(`/staff/clients/${created}`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Каримов Азиз');
});

test('новая бронь: клиент → выезд → туристы из карточки → скидка с комментарием', async ({ page, request }, info) => {
  const clients = await api<Array<{ id: string; fullName: string }>>(request, '/clients?Search=%D0%90%D0%B1%D0%B4%D1%83%D0%BB%D0%BB%D0%BE');
  await page.goto('/staff/bookings/new');
  await page.getByRole('searchbox', { name: 'Поиск клиента' }).fill('Абдулло');
  await page.getByRole('button', { name: new RegExp(clients[0].fullName) }).click();
  await expect(page).toHaveURL(/client=.*step=2/);
  await page.getByRole('combobox', { name: 'Тур' }).click();
  await page.getByRole('listbox').locator(`[data-value="${ANTALYA}"]`).click();
  await page.getByRole('combobox', { name: 'Выезд', exact: true }).click();
  await page.getByRole('listbox').locator(`[data-value="${MARCH_DEPARTURE}"]`).click();
  await page.getByRole('button', { name: 'Меньше: Взрослые' }).click();
  await expect(page.getByTestId('new-total')).not.toBeEmpty();
  await page.getByRole('button', { name: 'Дальше: туристы' }).click();
  await page.getByRole('button', { name: 'Из карточки клиента' }).click();
  await expect(page.getByLabel('Фамилия').first()).toHaveValue(clients[0].fullName.split(' ')[0]);
  await page.getByLabel('Внести паспорта сейчас').uncheck();
  await page.getByRole('button', { name: 'Дальше: проверка' }).click();
  await page.getByLabel('Ручная скидка, % (0–10)').fill('5');
  await expect(page.getByText('Для скидки напишите комментарий: за что она')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Создать бронь' })).toBeDisabled();
  await page.getByLabel('Комментарий (обязателен при скидке)').fill('Постоянный клиент');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'new-booking', info.project.name);

  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/v1/bookings', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Бронь создана', data: { id: '99999999-0000-0000-0000-000000000032', number: 'TA-2026-000099' } } });
  });
  await page.getByRole('button', { name: 'Создать бронь' }).click();
  await expect(page).toHaveURL(/\/staff\/bookings\/99999999-0000-0000-0000-000000000032/);
  expect(sent).toMatchObject({ clientId: clients[0].id, departureId: MARCH_DEPARTURE, adults: 1, manualDiscountPercent: 5, comment: 'Постоянный клиент' });
});

test('туры: редактор с вкладками языков и выездами, отмена выезда называет последствия', async ({ page }, info) => {
  await page.goto('/staff/tours');
  await page.getByRole('searchbox', { name: 'Поиск по названию или направлению' }).fill('Анталья');
  await expect(page).toHaveURL(url => url.searchParams.get('q') === 'Анталья');
  await expect(page.locator('tbody tr').first()).toContainText('Анталья');
  await page.locator('tbody tr').first().click();
  await expect(page).toHaveURL(/\/staff\/tours\/[0-9a-f-]{36}$/);
  await page.getByRole('tab', { name: 'TJ' }).click();
  await expect(page.getByText(/Таджикский необязателен/)).toBeVisible();
  await expect(page.getByLabel('Название', { exact: true })).toHaveValue('');
  await page.getByRole('tab', { name: 'RU' }).click();
  await expect(page.getByLabel('Название', { exact: true })).not.toHaveValue('');
  await expect(page.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
  await expect(page.getByRole('region', { name: 'Выезды' }).locator('tbody tr').first()).toBeVisible();
  await shot(page, 'tour', info.project.name);
  await page.getByRole('button', { name: /^Отменить выезд/ }).first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByTestId('departure-impact')).toContainText(/туристов|никто|не видит/);
  await expect(dialog.getByRole('button', { name: 'Отменить выезд' })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('должники, выезды и загрузка домов', async ({ page }, info) => {
  await page.goto('/staff/debtors');
  const wa = page.getByRole('link', { name: /^Написать в WhatsApp/ }).first();
  await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/992\d+\?text=.*TravelAgency/);
  await shot(page, 'debtors', info.project.name);

  await page.goto('/staff/departures');
  await page.getByRole('button', { name: '7 дней' }).click();
  await expect(page).toHaveURL(/days=7/);
  await expect(page.locator('tbody tr').first()).toBeVisible();
  await shot(page, 'departures', info.project.name);

  await page.goto('/staff/stay-occupancy');
  const table = page.getByRole('table', { name: 'По домам' });
  await expect(table.locator('tbody a').first()).toBeVisible();
  await expect(table.getByRole('columnheader', { name: 'Свободно' })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: 'Закрыто' })).toBeVisible();
  await shot(page, 'stay-occupancy', info.project.name);
});

test('брони гостевых домов: список и карточка с оплатой', async ({ page }, info) => {
  await page.goto('/staff/stay-bookings?status=Confirmed');
  await page.locator('tbody tr').first().getByRole('link').click();
  await expect(page).toHaveURL(/\/staff\/stay-bookings\/[0-9a-f-]{36}/);
  await expect(page.getByTestId('details-number')).toHaveText(/^GH-/);
  await expect(page.getByLabel('Сумма, сомони')).not.toHaveValue('');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'stay-bookings', info.project.name);
});
