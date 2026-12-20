import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

/**
 * Этап Ф-4: бронь тура клиентом, «Мои брони», детали брони и отмена.
 * Запись (POST /bookings, PUT туристов, отмена) подменяется в браузере: демо-база не меняется.
 */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const ANTALYA = '40000000-0000-0000-0000-000000000001';
const MARCH_DEPARTURE = '50000000-0000-0000-0000-000000000001';
const shot = (page: Page, name: string, project: string) =>
  page.screenshot({ path: path.join(SHOTS, `f4-${name}-${project.replace('chrome-', '')}.png`), fullPage: true });

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const BOOK_URL = `/book/tour/${MARCH_DEPARTURE}?tour=${ANTALYA}&adults=2&children=1`;

test.describe('Бронь тура Э-2.1', () => {
  test('без входа — на страницу входа с возвратом к брони', async ({ page }) => {
    await page.goto(BOOK_URL);
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fbook%2Ftour%2F/);
  });

  test('четыре шага: параметры, туристы, проверка, готово', async ({ page }, info) => {
    await signIn(page, DEMO.client);
    await page.addInitScript(() => localStorage.removeItem('ta.draft.tour'));
    await page.goto(`/tours/${ANTALYA}`);
    await page.getByRole('combobox', { name: 'Выезд', exact: true }).click();
    await page.getByRole('listbox').locator(`[data-value="${MARCH_DEPARTURE}"]`).click();
    await page.getByRole('radio', { name: /Superior/ }).check();
    await page.getByRole('button', { name: 'Больше: Дети' }).click();
    await expect(page.getByTestId('calc-total')).not.toBeEmpty();
    await page.getByRole('link', { name: 'Забронировать' }).click();

    // Шаг 1 — те же параметры, что на карточке тура, и та же цена.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Оформление брони');
    await expect(page.getByRole('radio', { name: /Superior/ })).toBeChecked();
    await expect(page.getByTestId('book-total')).toHaveText(/\d/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, 'step1', info.project.name);
    await page.getByRole('button', { name: 'Дальше: туристы' }).click();

    // Шаг 2 — проверки до отправки: пустые поля и состав по возрасту.
    await expect(page.getByRole('heading', { name: 'Кто едет' })).toBeVisible();
    await page.getByRole('button', { name: 'Следующий турист' }).click();
    await expect(page.getByText('Впишите фамилию').first()).toBeVisible();
    await page.getByRole('button', { name: 'Я тоже еду' }).click();
    const t1 = page.getByRole('group', { name: /Турист 1/ });
    await expect(t1.getByLabel('Фамилия')).toHaveValue('Рахимов');
    await expect(t1.getByLabel('Имя')).toHaveValue('Фаррух');
    await t1.getByLabel('Дата рождения').fill('1988-04-12');
    await page.getByRole('button', { name: /^2( !)?$/, exact:true }).click();
    const t2 = page.getByRole('group', { name: /Турист 2/ });
    await t2.getByLabel('Фамилия').fill('Рахимова');
    await t2.getByLabel('Имя').fill('Зарина');
    await t2.getByLabel('Дата рождения').fill('1990-09-03');
    await page.getByRole('button', { name: /^3( !)?$/, exact:true }).click();
    const t3 = page.getByRole('group', { name: /Турист 3/ });
    await t3.getByLabel('Фамилия').fill('Рахимов');
    await t3.getByLabel('Имя').fill('Карим');
    await t3.getByLabel('Дата рождения').fill('1995-01-20');
    await page.getByRole('button', { name: 'Дальше: проверка' }).click();
    await expect(page.getByText(/По датам рождения получается 3 взрослых, а в брони — 2 взрослых, 1 ребёнок/)).toBeVisible();
    await t3.getByLabel('Дата рождения').fill('2019-06-15');
    await expect(t3).toContainText('ребёнок');
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, 'step2', info.project.name);
    await page.getByRole('button', { name: 'Дальше: проверка' }).click();

    // Шаг 3 — таблица штрафов по датам этого выезда и согласие.
    await expect(page.getByRole('heading', { name: 'Проверьте бронь' })).toBeVisible();
    await expect(page.getByRole('table')).toContainText('бесплатно');
    await expect(page.getByRole('table')).toContainText('100 %');
    const submit = page.getByRole('button', { name: /Забронировать, предоплата/ });
    await expect(submit).toBeDisabled();
    await page.getByLabel('Я проверил данные и согласен с условиями отмены').check();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, 'step3', info.project.name);

    // Отправка подменена: проверяем, что ушло на сервер, и показываем «Готово».
    let sent: Record<string, unknown> | null = null;
    await page.route('**/api/v1/bookings', async (route) => {
      sent = route.request().postDataJSON();
      const expiresAt = new Date(Date.now() + 72 * 3_600_000).toISOString();
      await route.fulfill({
        status: 201,
        json: { success: true, data: { id: '99999999-0000-0000-0000-000000000001', number: 'TA-2026-000099', status: 'New', totalAmount: 1_200_000, prepaymentAmount: 360_000, expiresAt } },
      });
    });
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Бронь оформлена' })).toBeVisible();
    await expect(page.getByTestId('booking-number')).toHaveText('TA-2026-000099');
    await expect(page.getByTestId('countdown')).toHaveText(/7[01] ч \d+ мин/);
    expect(sent).toMatchObject({ departureId: MARCH_DEPARTURE, adults: 2, children: 1, infants: 0 });
    expect((sent as unknown as { tourists: unknown[] }).tourists).toHaveLength(3);
    expect(await page.evaluate(() => localStorage.getItem('ta.draft.tour'))).toBeNull();
    await shot(page, 'done', info.project.name);
  });

  test('черновик без паспортов: после возврата предлагает продолжить', async ({ page }) => {
    await signIn(page, DEMO.client);
    await page.goto(`${BOOK_URL}&step=2`);
    await page.getByRole('checkbox', { name: 'Внести паспорта сейчас' }).check();
    const t1 = page.getByRole('group', { name: /Турист 1/ });
    await t1.getByLabel('Фамилия').fill('Назарова');
    await t1.getByLabel('Паспорт', { exact: true }).fill('P1234567');
    const draft = await page.evaluate(() => localStorage.getItem('ta.draft.tour'));
    expect(draft).toContain('Назарова');
    expect(draft).not.toContain('P1234567');

    await page.reload();
    await page.getByRole('button', { name: 'Продолжить' }).click();
    await expect(page.getByRole('group', { name: /Турист 1/ }).getByLabel('Фамилия')).toHaveValue('Назарова');
  });

  test('места закончились — понятное сообщение и ссылка на другие даты', async ({ page }) => {
    await signIn(page, DEMO.client);
    await page.addInitScript(() => localStorage.removeItem('ta.draft.tour'));
    await page.goto(`${BOOK_URL}&step=2`);
    const fill = async (n: number, last: string, birth: string) => {
      await page.getByRole('button', { name: String(n), exact: true }).click();
      const g = page.getByRole('group', { name: new RegExp(`Турист ${n}`) });
      await g.getByLabel('Фамилия').fill(last);
      await g.getByLabel('Имя').fill('Тест');
      await g.getByLabel('Дата рождения').fill(birth);
    };
    await fill(1, 'Один', '1980-01-01');
    await fill(2, 'Два', '1981-01-01');
    await fill(3, 'Три', '2018-01-01');
    await page.getByRole('button', { name: 'Дальше: проверка' }).click();
    await page.getByLabel('Я проверил данные и согласен с условиями отмены').check();
    await page.route('**/api/v1/bookings', (route) =>
      route.fulfill({ status: 409, json: { success: false, message: 'Недостаточно свободных мест на выезде — их только что заняли', errors: [] } }),
    );
    await page.getByRole('button', { name: /Забронировать, предоплата/ }).click();
    await expect(page.getByRole('alert')).toContainText('их только что заняли');
    await expect(page.getByRole('alert').getByRole('link', { name: 'Показать другие даты' })).toBeVisible();
  });
});

test.describe('Мои брони Э-2.3 и детали Э-2.4', () => {
  test('вкладки и карточки броней туров и гостевых домов', async ({ page }, info) => {
    await signIn(page, DEMO.client);
    await page.goto('/account/bookings?tab=past');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Мои брони');
    await expect(page.getByRole('tab', { name: /Прошедшие/ })).toHaveAttribute('aria-selected', 'true');
    const panel = page.getByRole('tabpanel');
    await expect(panel.getByText('TA-2026-000001')).toBeVisible();
    await expect(panel.getByText('GH-2026-000004')).toBeVisible();
    await shot(page, 'my-bookings', info.project.name);
    await page.getByRole('tab', { name: /Отменённые/ }).click();
    await expect(page).toHaveURL(/tab=cancelled/);
  });

  test('детали брони: туристы, платежи, история, календарь', async ({ page }, info) => {
    await signIn(page, DEMO.client);
    await page.goto('/account/bookings?tab=past');
    await page.getByRole('link', { name: /TA-2026-000001/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Анталья: море и каньоны');
    await expect(page.getByRole('region', { name: 'Туристы' })).toContainText('Назарова Мадина');
    await expect(page.getByTestId('b-total')).toHaveText('1 086 000 сом.');
    await page.getByRole('button',{name:'Платежи',exact:true}).click();
    await expect(page.getByRole('region', { name: 'Платежи' })).toBeVisible();
    await page.getByRole('button',{name:'История',exact:true}).click();
    await expect(page.getByRole('region', { name: 'История' })).toBeVisible();
    await page.getByRole('button',{name:'Туристы',exact:true}).click();
    // Завершённую бронь нельзя ни отменить, ни менять.
    await expect(page.getByRole('button', { name: 'Отменить бронь' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Изменить туристов' })).toHaveCount(0);
    await shot(page, 'details', info.project.name);
  });

  test('чужая или несуществующая бронь — «не найдена»', async ({ page }) => {
    await signIn(page, DEMO.client);
    await page.goto('/account/bookings/00000000-0000-0000-0000-000000000099');
    await expect(page.getByRole('heading', { name: 'Бронь не найдена' })).toBeVisible();
  });

  test('отмена: штраф и возврат до отправки, причина обязательна, итог от сервера', async ({ page, request }, info) => {
    // Активная бронь подменяется: в демо-базе у клиента только завершённые.
    const { user } = await loginResult(request, DEMO.client);
    const start = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
    const end = new Date(Date.now() + 17 * 86_400_000).toISOString().slice(0, 10);
    const id = '99999999-0000-0000-0000-000000000002';
    const booking = {
      id,
      number: 'TA-2026-000098',
      status: 'Paid',
      clientName: user.fullName,
      tourId: ANTALYA,
      tourTitle: 'Анталья, 7 ночей',
      destinationName: 'Анталья',
      startDate: start,
      endDate: end,
      roomTypeName: 'Standard',
      mealPlanName: 'Всё включено',
      adultsCount: 2,
      childrenCount: 0,
      infantsCount: 0,
      totalAmount: 1_000_000,
      prepaymentAmount: 300_000,
      paidAmount: 1_000_000,
      debtAmount: 0,
      penaltyAmount: 0,
      expiresAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      tourists: [
        { id: 't1', lastName: 'Рахимов', firstName: 'Фаррух', birthDate: '1988-04-12', category: 'Adult', passportNumber: 'P1111111', passportExpiry: '2030-01-01' },
        { id: 't2', lastName: 'Рахимова', firstName: 'Зарина', birthDate: '1990-09-03', category: 'Adult', passportNumber: 'P2222222', passportExpiry: '2030-01-01' },
      ],
      services: [],
      payments: [{ id: 'p1', type: 'Payment', method: 'Card', amount: 1_000_000, paidAt: new Date().toISOString() }],
      history: [{ fromStatus: 'New', toStatus: 'Paid', changedAt: new Date().toISOString() }],
      warnings: [],
    };
    let reason = '';
    await page.route(`**/api/v1/bookings/${id}`, (route) => route.fulfill({ json: { success: true, data: booking } }));
    await page.route(`**/api/v1/bookings/${id}/cancel-preview`, (route) => route.fulfill({
      json: { success: true, data: { id, number: booking.number, status: 'Paid', daysBeforeStart: 10, penaltyPercent: 50, penaltyAmount: 500_000, paidAmount: 1_000_000, refundAmount: 500_000 } },
    }));
    await page.route(`**/api/v1/bookings/${id}/cancel`, async (route) => {
      reason = route.request().postDataJSON().reason;
      await route.fulfill({
        json: { success: true, data: { id, number: booking.number, status: 'Cancelled', daysBeforeStart: 10, penaltyPercent: 50, penaltyAmount: 500_000, paidAmount: 1_000_000, refundAmount: 500_000 } },
      });
    });
    await signIn(page, DEMO.client);
    await page.goto(`/account/bookings/${id}`);

    // Заграничный тур за 10 дней: 50 % штрафа, вернётся 500 000.
    await page.getByRole('button', { name: 'Отменить бронь' }).click();
    const dialog = page.getByRole('dialog', { name: /Отмена брони TA-2026-000098/ });
    await expect(dialog.getByTestId('cancel-estimate')).toContainText('50 % · 500 000 сом.');
    const confirm = dialog.getByRole('button', { name: 'Отменить бронь, вернуть 500 000 сом.' });
    await dialog.getByLabel('Понимаю, что отмену нельзя вернуть').check();
    await confirm.click();
    await expect(dialog.getByText('Напишите причину — это поможет менеджеру')).toBeVisible();
    await shot(page, 'cancel', info.project.name);
    await dialog.getByLabel('Почему отменяете').fill('Изменились планы');
    await confirm.click();
    await expect(page.getByRole('status')).toContainText('Штраф — 500 000 сом., к возврату — 500 000 сом.');
    expect(reason).toBe('Изменились планы');
  });
});
