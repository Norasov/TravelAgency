import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { asAdmin, PARTNERS, PAYOUTS } from './admin';
import { DEMO, loginResult } from './session';

/**
 * Этап Ф-8: панель администратора. Чтение справочников, курсов и объектов на проверке — из настоящего API,
 * закрытые для менеджера списки и вся запись подменяются в браузере (см. e2e/admin.ts).
 */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const PENDING_TOUR = '80000000-0000-0000-0000-000000000010';
const PENDING_STAY = '90000000-0000-0000-0000-000000000005';
const shot = (page: Page, name: string, project: string) =>
  page.screenshot({ path: path.join(SHOTS, `f8-${name}-${project.replace('chrome-', '')}.png`), fullPage: true });

/** Подменяет одну запись и запоминает тело запроса. */
async function capture(page: Page, method: string, pathname: string | RegExp, message = 'Сохранено') {
  const sent: { body: Record<string, unknown> | null; url: string } = { body: null, url: '' };
  await page.route(
    (url) => (typeof pathname === 'string' ? url.pathname === `/api/v1${pathname}` : pathname.test(url.pathname)),
    async (route) => {
      if (route.request().method() !== method) return route.fallback();
      sent.body = route.request().postDataJSON() ?? {};
      sent.url = route.request().url();
      await route.fulfill({ json: { success: true, code: 200, message, data: {} } });
    },
  );
  return sent;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await asAdmin(page);
});

test('очередь объектов закрыта для гостей и менеджеров на настоящем API', async ({ page }) => {
  for (const path of ['/api/v1/tours/pending', '/api/v1/guesthouses/pending']) {
    expect((await page.request.get(path)).status()).toBe(401);
    const { token } = await loginResult(page.request, DEMO.manager);
    expect((await page.request.get(path, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(403);
  }
});

test('меню: администратор видит разделы менеджера и группу «Администрирование»', async ({ page }) => {
  await page.goto('/staff');
  const nav = page.getByRole('navigation', { name: 'Панель сотрудника' });
  await nav.locator('summary').click();
  for (const name of ['Рабочий стол', 'Пользователи', 'Партнёры', 'Модерация', 'Справочники', 'Валюты и курсы', 'Отчёты', 'Выплаты партнёрам']) {
    await expect(nav.getByRole('link', { name })).toBeVisible();
  }
  await nav.locator('summary').click();
  // Курсы в демо-базе старше 48 часов — предупреждение видно и на рабочем столе, со ссылкой для администратора.
  await expect(page.getByTestId('stale-rates')).toContainText('Курсы валют не обновлялись');
  await page.getByTestId('stale-rates').getByRole('link', { name: 'Обновить курсы' }).click();
  await expect(page).toHaveURL(/\/admin\/currencies$/);
});

test('пользователи: поиск, новый сотрудник с проверкой полей, блокировка с подтверждением', async ({ page }, info) => {
  await page.goto('/admin/users');
  await expect(page.locator('tbody tr')).toHaveCount(4);
  await shot(page, 'users', info.project.name);
  await page.getByLabel('Поиск').fill('шарипов');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page).toHaveURL(/q=/);
  await expect(page.locator('tbody tr').first()).toContainText('Заблокирован');
  await page.getByLabel('Поиск').fill('');

  await page.getByRole('button', { name: 'Новый сотрудник' }).click();
  const dialog = page.getByRole('dialog', { name: 'Новый сотрудник' });
  await dialog.getByLabel('Временный пароль').fill('short');
  await dialog.getByRole('button', { name: 'Создать сотрудника' }).click();
  await expect(dialog.getByText('Не короче 8 символов и хотя бы одна цифра')).toBeVisible();
  await expect(dialog.getByText('Проверьте email')).toBeVisible();
  const created = await capture(page, 'POST', '/users', 'Сотрудник создан');
  await dialog.getByLabel('ФИО').fill('Юсупова Зарина');
  await dialog.getByLabel('Email').fill('yusupova@travelagency.tj');
  await dialog.getByLabel('Временный пароль').fill('Start2027');
  await dialog.getByRole('button', { name: 'Создать сотрудника' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Сотрудник создан' })).toBeVisible();
  expect(created.body).toMatchObject({ fullName: 'Юсупова Зарина', email: 'yusupova@travelagency.tj', role: 'Manager', password: 'Start2027' });

  const blocked = await capture(page, 'PATCH', /\/api\/v1\/users\/.+\/status$/, 'Пользователь заблокирован');
  await page.getByRole('button', { name: 'Заблокировать: Каримова Нигина' }).click();
  const confirm = page.getByRole('dialog', { name: 'Заблокировать: Каримова Нигина' });
  await expect(confirm).toContainText('не сможет войти');
  await confirm.getByRole('button', { name: 'Заблокировать' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Пользователь заблокирован' })).toBeVisible();
  expect(blocked.body).toEqual({ isActive: false });
});

test('партнёры: очередь заявок, одобрение только с комиссией, реквизиты видны до решения', async ({ page }, info) => {
  await page.goto('/admin/partners');
  await expect(page.getByRole('button', { name: 'Заявки', pressed: true })).toBeVisible();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await shot(page, 'partners', info.project.name);
  await page.getByRole('button', { name: `Одобрить: ${PARTNERS[0].companyName}` }).click();
  const dialog = page.getByRole('dialog', { name: `Одобрить: ${PARTNERS[0].companyName}` });
  await expect(dialog).toContainText(PARTNERS[0].payoutDetails!);
  await dialog.getByLabel('Комиссия агентства, %').fill('45');
  await dialog.getByRole('button', { name: 'Одобрить' }).click();
  await expect(dialog.getByText('Комиссия — от 0 до 30 %')).toBeVisible();
  const sent = await capture(page, 'PATCH', `/partners/${PARTNERS[0].id}/status`, 'Партнёр одобрен');
  await dialog.getByLabel('Комиссия агентства, %').fill('12,5');
  await dialog.getByRole('button', { name: 'Одобрить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Партнёр одобрен' })).toBeVisible();
  expect(sent.body).toEqual({ status: 'Approved', commissionPercent: 12.5 });

  await page.getByRole('button', { name: 'Заблокированные' }).click();
  await expect(page).toHaveURL(/status=Blocked/);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.locator('tbody tr').first()).toContainText('Старый оператор');
});

test('модерация тура: вид как у клиента, отказ без причины невозможен, одобрение', async ({ page }, info) => {
  await page.goto('/admin/moderation');
  await expect(page.getByTestId('queue')).toHaveText('2');
  await expect(page.getByTestId('pending-tour')).toContainText('Тур на проверке');
  await expect(page.getByTestId('pending-stay')).toContainText('Мургаб');
  await page.getByTestId('pending-tour').getByRole('button', { name: /Тур на проверке/ }).click();
  await expect(page).toHaveURL(new RegExp(`kind=tour&id=${PENDING_TOUR}`));
  await page.getByLabel('Ссылка или номер').fill(`http://localhost:5173/tours/${PENDING_TOUR}`);
  await page.getByRole('button', { name: 'Открыть', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`kind=tour&id=${PENDING_TOUR}`));
  const review = page.getByRole('article');
  await expect(review.getByText('На проверке')).toBeVisible();
  await expect(review.getByRole('link', { name: 'Открыть как увидит клиент' })).toHaveAttribute('href', `/tours/${PENDING_TOUR}`);
  await shot(page, 'moderation', info.project.name);

  await review.getByRole('button', { name: 'Отклонить с комментарием', exact: true }).click();
  await expect(review.getByText(/снова отправить её на проверку/)).toBeVisible();
  await review.getByRole('button', { name: 'Отклонить с причиной' }).click();
  await expect(review.getByText('Без причины отклонить нельзя')).toBeVisible();
  const rejected = await capture(page, 'PATCH', `/tours/${PENDING_TOUR}/moderation`, 'Тур отклонён');
  await review.getByLabel('Причина отказа').fill('Добавьте фото бани и программу по дням');
  await review.getByRole('button', { name: 'Отклонить с причиной' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Тур отклонён' })).toBeVisible();
  expect(rejected.body).toEqual({ status: 'Rejected', comment: 'Добавьте фото бани и программу по дням' });
});

test('модерация дома по номеру: комнаты видны, одобрение отправляет статус', async ({ page }) => {
  await page.goto('/admin/moderation');
  await page.getByRole('button', { name: 'Гостевой дом' }).click();
  await page.getByLabel('Ссылка или номер').fill(PENDING_STAY);
  await page.keyboard.press('Enter');
  const review = page.getByRole('article');
  await expect(review.getByRole('heading', { name: /Мургаб/i })).toBeVisible();
  await expect(review.getByRole('region', { name: 'Комнаты и цены' }).or(review.getByText('Комнат нет'))).toBeVisible();
  const sent = await capture(page, 'PATCH', `/guesthouses/${PENDING_STAY}/moderation`, 'Гостевой дом одобрен и опубликован');
  await review.getByRole('button', { name: 'Одобрить и опубликовать' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Гостевой дом одобрен' })).toBeVisible();
  expect(sent.body).toEqual({ status: 'Approved', comment: null });
});

test('справочники: направление с турами сразу предлагает «Сделать неактивным», правка сохраняет поля', async ({ page }, info) => {
  await page.goto('/admin/dictionaries');
  const row = page.locator('tbody tr').filter({ hasText: 'Искандеркуль' });
  await expect(row).toBeVisible();
  await shot(page, 'dictionaries', info.project.name);
  await row.getByRole('button', { name: 'Удалить: Искандеркуль' }).click();
  const dialog = page.getByRole('dialog', { name: 'Удалить: Искандеркуль' });
  await expect(dialog.getByTestId('has-tours')).toContainText('удалить его нельзя');
  await expect(dialog.getByRole('button', { name: 'Удалить', exact: true })).toHaveCount(0);
  const sent = await capture(page, 'PUT', /\/api\/v1\/destinations\/.+/);
  await dialog.getByRole('button', { name: 'Сделать неактивным' }).click();
  await expect(page.getByRole('status').filter({ hasText: '«Искандеркуль» больше не показывается на сайте' })).toBeVisible();
  expect(sent.body).toMatchObject({ name: 'Искандеркуль', isActive: false });
  expect(String(sent.body?.countryId)).toMatch(/^[0-9a-f-]{36}$/);

  await page.getByRole('button', { name: 'Типы номеров' }).click();
  await expect(page).toHaveURL(/tab=room-types/);
  await page.getByRole('button', { name: 'Новый тип номера' }).click();
  const form = page.getByRole('dialog', { name: 'Новый тип номера' });
  await form.getByLabel('Название').fill('Сьют');
  await form.getByLabel('Коэффициент цены').fill('4');
  await form.getByRole('button', { name: 'Сохранить' }).click();
  await expect(form.getByText('Коэффициент — от 1 до 3')).toBeVisible();
});

test('администратор задаёт высоту направления с проверкой диапазона', async ({ page }) => {
  await page.goto('/admin/dictionaries');
  await page.getByRole('button', { name: 'Изменить: Искандеркуль' }).click();
  const dialog = page.getByRole('dialog', { name: 'Изменить: Искандеркуль' });
  const altitude = dialog.getByLabel('Высота над уровнем моря, м');
  await altitude.fill('9001');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog.getByText('Укажите целое число от 0 до 9000')).toBeVisible();
  const sent = await capture(page, 'PUT', /\/api\/v1\/destinations\/.+/);
  await altitude.fill('2500');
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog).toBeHidden();
  expect(sent.body).toMatchObject({ altitudeMeters: 2500 });
});

test('Б-13: справочник показывает и сохраняет таджикское название и описание', async ({ page }) => {
  // Таджикская версия записи подменяется: в демо-базе переводов справочников нет.
  await page.route(/\/api\/v1\/destinations\/[0-9a-f-]{36}$/, async (route) => {
    if (route.request().method() !== 'GET' || route.request().headers()['accept-language'] !== 'tg') return route.fallback();
    const json = await (await route.fetch()).json();
    await route.fulfill({ json: { ...json, data: { ...json.data, name: 'Искандаркӯл' } } });
  });
  await page.goto('/admin/dictionaries');
  await page.getByRole('button', { name: 'Изменить: Искандеркуль' }).click();
  const dialog = page.getByRole('dialog', { name: 'Изменить: Искандеркуль' });
  await expect(dialog.getByLabel('Название по-таджикски')).toHaveValue('Искандаркӯл');
  await dialog.getByLabel('Описание по-таджикски').fill('Кӯли кӯҳӣ');
  const sent = await capture(page, 'PUT', /\/api\/v1\/destinations\/.+/);
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(dialog).toBeHidden();
  expect(sent.body).toMatchObject({ name: 'Искандеркуль', nameTg: 'Искандаркӯл', descriptionTg: 'Кӯли кӯҳӣ' });
});

test('валюты: устаревший курс подсвечен, новый курс с подсказкой пересчёта', async ({ page }, info) => {
  await page.goto('/admin/currencies');
  await expect(page.getByRole('alert')).toContainText('Курсы не обновлялись больше 48 часов');
  const usd = page.locator('tbody tr').filter({ hasText: 'USD' });
  await expect(usd).toContainText('старше 48 часов');
  await shot(page, 'currencies', info.project.name);
  await usd.getByRole('button', { name: 'Курс USD' }).click();
  const dialog = page.getByRole('dialog', { name: 'Курс USD' });
  await dialog.getByLabel('Сколько сомони за 1 USD').fill('20');
  await expect(dialog.getByText(/Курс меняется на/)).toBeVisible();
  const sent = await capture(page, 'PUT', '/currencies/USD/rate', 'Курс обновлён');
  await dialog.getByLabel('Сколько сомони за 1 USD').fill('10,95');
  await expect(dialog.getByText('Тогда 100 сомони ≈ 9,13 USD.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Курс обновлён' })).toBeVisible();
  expect(sent.body).toEqual({ rateToTjs: 10.95 });
});

test('отчёты: период в адресе, графики с подсказкой и таблицы с числами', async ({ page }, info) => {
  await page.goto('/admin/reports?p=year');
  await expect(page.getByRole('button', { name: 'С начала года', pressed: true })).toBeVisible();
  await expect(page.getByTestId('sales')).toContainText('1 284');
  const report=page.getByRole('region',{name:'Выручка по месяцам'});
  await expect(report.getByText(/В среднем за месяц/)).toBeVisible();
  await expect(report.getByText('Максимум').first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Внутренний и выездной туризм' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Топ направлений по выручке' }).getByRole('listitem')).toHaveCount(7);
  await page.mouse.move(0, 0);
  await shot(page, 'reports', info.project.name);
  await page.getByText('Показать числа таблицей').first().click();
  await expect(page.getByRole('region', { name: 'Выручка по месяцам' }).getByRole('row')).toHaveCount(13);
});

test('выплаты: отметка о переводе с суммой, партнёром и реквизитами', async ({ page }, info) => {
  await page.goto('/admin/payouts');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await shot(page, 'payouts', info.project.name);
  const sent = await capture(page, 'PATCH', `/payouts/${PAYOUTS[0].id}/paid`, 'Выплата отмечена');
  await page.getByRole('button', { name: `Отметить выплаченной: ${PAYOUTS[0].partnerName}` }).click();
  const dialog = page.getByRole('dialog', { name: 'Отметить выплату' });
  await expect(dialog).toContainText('8 575');
  await expect(dialog).toContainText(PAYOUTS[0].payoutDetails!);
  await dialog.getByRole('button', { name: 'Да, переведено' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Выплата отмечена' })).toBeVisible();
  expect(sent.body).toEqual({});
});

test('менеджер в разделы администратора не попадает', async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
  await page.goto('/admin/users');
  await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible();
});
