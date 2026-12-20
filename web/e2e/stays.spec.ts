import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { DEMO, loginResult, signIn } from './session';

/**
 * Этап Ф-5: каталог и карточка гостевого дома, бронь, бронь дома в «Моих бронях».
 * Запись (POST брони, отмена) подменяется в браузере: демо-база не меняется.
 */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const PAMIR = '90000000-0000-0000-0000-000000000001';
const shot = (page: Page, name: string, project: string) =>
  page.screenshot({ path: path.join(SHOTS, `f5-${name}-${project.replace('chrome-', '')}.png`), fullPage: true });

/** Дата через n дней, yyyy-mm-dd по местному времени. */
const inDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const CHECK_IN = inDays(30);
const CHECK_OUT = inDays(33);

async function doubleRoom(request: APIRequestContext) {
  const res = await (await request.get(`/api/v1/guesthouses/${PAMIR}`)).json();
  return res.data.rooms.find((r: { capacity: number }) => r.capacity === 2) as { id: string; pricePerNight: number; name: string };
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('Гостевые дома Э-1.6 и Э-1.7', () => {
  test('каталог: фильтры в адресе, свободные комнаты на даты', async ({ page }, info) => {
    await page.goto('/stays');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/гостевые дома/i);
    await expect(page.getByRole('status')).toContainText(/Найдено \d+ дом/);
    const all = await page.locator('main ul > li article').count();
    expect(all).toBeGreaterThan(3);

    // «Только со свободными» без дат недоступна: сервер считает свободные комнаты только на даты.
    await page.getByRole('button',{name:'Фильтры',exact:true}).click();
    await expect(page.getByLabel('Только со свободными комнатами')).toBeDisabled();
    await page.getByLabel('Завтрак включён').check();
    await expect(page).toHaveURL(/breakfast=1/);
    await expect.poll(() => page.locator('main ul > li article').count()).toBeLessThan(all);

    await page.goto(`/stays?checkIn=${CHECK_IN}&checkOut=${CHECK_OUT}&guests=2`);
    await expect(page.getByRole('status')).toContainText('3 ночи');
    await expect(page.locator('main ul > li article').first()).toContainText(/свободн/);
    // Карточка ведёт на дом с теми же датами и гостями.
    await expect(page.getByRole('link', { name: 'Памир Лодж' })).toHaveAttribute('href', `/stays/${PAMIR}?checkIn=${CHECK_IN}&checkOut=${CHECK_OUT}&guests=2`);
    await shot(page, 'catalog', info.project.name);
  });

  test('карточка дома: комнаты, итог за все ночи, вход для брони', async ({ page, request }, info) => {
    const room = await doubleRoom(request);
    await page.goto(`/stays/${PAMIR}?checkIn=${CHECK_IN}&checkOut=${CHECK_OUT}&guests=2`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Памир Лодж');
    const row = page.locator('article', { has: page.getByRole('heading', { name: room.name }) });
    await expect(row.getByTestId('room-total')).toHaveText(`${(room.pricePerNight * 3).toLocaleString('ru-RU').replace(/\s/g, ' ')} сом. за 3 ночи`);
    await expect(page.getByText('Телефон хозяина откроется после оплаты брони.')).toBeVisible();
    await expect(row.getByRole('link', { name: 'Войти и забронировать' })).toHaveAttribute('href', new RegExp(`^/login\\?returnTo=%2Fbook%2Fstay%2F${room.id}`));
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, 'stay', info.project.name);

    // 40 ночей сервер не примет — его объяснение видно сразу.
    await page.goto(`/stays/${PAMIR}?checkIn=${CHECK_IN}&checkOut=${inDays(70)}`);
    await expect(page.getByRole('alert')).toContainText('Не больше 30 ночей в одной брони');
  });

  test('несуществующий дом — понятная страница', async ({ page }) => {
    await page.goto('/stays/00000000-0000-0000-0000-000000000099');
    await expect(page.getByRole('heading', { name: 'Гостевой дом не найден' })).toBeVisible();
  });
});

test.describe('Бронь гостевого дома Э-2.2', () => {
  test('даты, комнаты, гости → проверка → готово с предупреждением о 24 часах', async ({ page, request }, info) => {
    const room = await doubleRoom(request);
    await signIn(page, DEMO.client);
    await page.goto(`/stays/${PAMIR}?checkIn=${CHECK_IN}&checkOut=${CHECK_OUT}&guests=3`);
    const row = page.locator('article', { has: page.getByRole('heading', { name: room.name }) });
    // Трое в двухместных — нужно две комнаты.
    await expect(row).toContainText('Для 3 гостей нужно комнат: 2');
    await row.getByRole('link', { name: 'Забронировать' }).click();

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Бронь гостевого дома');
    const total = room.pricePerNight * 3 * 2;
    const fmt = (n: number) => `${n.toLocaleString('ru-RU').replace(/\s/g, ' ')} сом.`;
    await expect(page.getByTestId('stay-total')).toHaveText(fmt(total));
    // За 30 дней до заезда — предоплата 30 %.
    await expect(page.getByTestId('stay-prepayment')).toHaveText(fmt(Math.round(total * 0.3)));
    await page.getByRole('button', { name: 'Меньше: Гости' }).click();
    await expect(page).toHaveURL(/guests=2/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, 'book-step1', info.project.name);
    await page.getByRole('button', { name: 'Дальше: проверка' }).click();

    await expect(page.getByRole('table')).toContainText('бесплатно');
    await expect(page.getByRole('table')).toContainText('30 %');
    let sent: Record<string, unknown> | null = null;
    await page.route('**/api/v1/guesthouse-bookings', async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        json: {
          success: true,
          data: { id: '99999999-0000-0000-0000-000000000011', number: 'GH-2026-000099', status: 'New', totalAmount: total, prepaymentAmount: Math.round(total * 0.3), expiresAt: new Date(Date.now() + 24 * 3_600_000).toISOString() },
        },
      });
    });
    await page.getByLabel('Я проверил данные и согласен с условиями отмены').check();
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(page, 'book-step2', info.project.name);
    await page.getByRole('button', { name: /Забронировать, предоплата/ }).click();
    await expect(page.getByRole('heading', { name: 'Бронь оформлена' })).toBeVisible();
    await expect(page.getByText(/Без предоплаты бронь сгорит через 24 часа/)).toBeVisible();
    await expect(page.getByTestId('countdown')).toHaveText(/2[34] ч \d+ мин/);
    expect(sent).toMatchObject({ roomId: room.id, checkIn: CHECK_IN, checkOut: CHECK_OUT, roomsCount: 2, guestsCount: 2 });
    await shot(page, 'book-done', info.project.name);
  });

  test('комнату только что заняли — сообщение и ссылка на другие комнаты', async ({ page, request }) => {
    const room = await doubleRoom(request);
    await signIn(page, DEMO.client);
    await page.goto(`/book/stay/${room.id}?stay=${PAMIR}&checkIn=${CHECK_IN}&checkOut=${CHECK_OUT}&guests=2&rooms=1&step=2`);
    await page.route('**/api/v1/guesthouse-bookings', (route) =>
      route.fulfill({ status: 409, json: { success: false, message: 'Свободных комнат не хватает (нет мест на ночь 01.01.2027)', errors: [] } }),
    );
    await page.getByLabel('Я проверил данные и согласен с условиями отмены').check();
    await page.getByRole('button', { name: /Забронировать, предоплата/ }).click();
    await expect(page.getByRole('alert')).toContainText('Свободных комнат не хватает');
    await expect(page.getByRole('alert').getByRole('link', { name: 'Посмотреть другие комнаты' })).toBeVisible();
  });
});

test.describe('Бронь дома в «Моих бронях»', () => {
  test('из списка — в детали: оплата, телефон хозяина после оплаты', async ({ page, request }, info) => {
    const { token } = await loginResult(request, DEMO.client);
    const my = await (await request.get('/api/v1/guesthouse-bookings/my', { headers: { Authorization: `Bearer ${token}` } })).json();
    const demo = my.data[0] as { id: string; number: string; guesthouseName: string };
    await signIn(page, DEMO.client);
    await page.goto('/account/bookings?tab=past');
    await page.getByRole('link', { name: new RegExp(demo.number) }).click();
    await expect(page).toHaveURL(new RegExp(`/account/bookings/stay/${demo.id}`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(demo.guesthouseName);
    await expect(page.getByRole('region', { name: 'Хозяин дома' }).getByRole('link')).toHaveAttribute('href', /^tel:\+992/);
    await expect(page.getByRole('region', { name: 'Платежи' })).toBeVisible();
    await shot(page, 'stay-booking', info.project.name);
  });

  test('отмена до предоплаты — без штрафа', async ({ page }) => {
    const id = '99999999-0000-0000-0000-000000000012';
    const booking = {
      id,
      number: 'GH-2026-000098',
      status: 'New',
      guesthouseId: PAMIR,
      guesthouseName: 'Памир Лодж',
      address: 'Хорог, ул. Центральная, 10',
      roomName: 'Двухместная',
      checkIn: inDays(3),
      checkOut: inDays(5),
      nights: 2,
      roomsCount: 1,
      guestsCount: 2,
      pricePerNight: 250,
      totalAmount: 500,
      prepaymentAmount: 500,
      paidAmount: 0,
      debtAmount: 500,
      penaltyAmount: 0,
      phone: null,
      expiresAt: new Date(Date.now() + 20 * 3_600_000).toISOString(),
      createdAt: new Date().toISOString(),
      payments: [],
      history: [{ toStatus: 'New', changedAt: new Date().toISOString() }],
    };
    await page.route(`**/api/v1/guesthouse-bookings/${id}`, (route) => route.fulfill({ json: { success: true, data: booking } }));
    await page.route(`**/api/v1/guesthouse-bookings/${id}/cancel-preview`, (route) => route.fulfill({
      json: { success: true, data: { id, number: booking.number, status: 'New', daysBeforeStart: 3, penaltyPercent: 0, penaltyAmount: 0, paidAmount: 0, refundAmount: 0 } },
    }));
    await page.route(`**/api/v1/guesthouse-bookings/${id}/cancel`, (route) =>
      route.fulfill({ json: { success: true, data: { id, number: booking.number, status: 'Cancelled', daysBeforeStart: 3, penaltyPercent: 0, penaltyAmount: 0, paidAmount: 0, refundAmount: 0 } } }),
    );
    await signIn(page, DEMO.client);
    await page.goto(`/account/bookings/stay/${id}`);
    await expect(page.getByText('Телефон хозяина откроется после оплаты брони.')).toBeVisible();
    await page.getByRole('button', { name: 'Отменить бронь' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByTestId('cancel-estimate')).toContainText('0 % · 0 сом.');
    await dialog.getByLabel('Почему отменяете').fill('Поменялись даты');
    await dialog.getByLabel('Понимаю, что отмену нельзя вернуть').check();
    await dialog.getByRole('button', { name: 'Отменить бронь', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Бронь отменена');
  });
});
