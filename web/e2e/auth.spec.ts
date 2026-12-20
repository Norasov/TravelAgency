import path from 'node:path';
import { expect, test } from '@playwright/test';
import { DEMO, DEMO_PASSWORD, loginResult, signIn } from './session';

/** Этап Ф-3: вход, регистрация клиента и партнёра, сброс пароля, профиль, доступ к кабинетам. */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const shot = (name: string, project: string) => path.join(SHOTS, `f3-${name}-${project.replace('chrome-', '')}.png`);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('Вход Э-1.8', () => {
  test('кабинет без входа ведёт на вход и возвращает обратно', async ({ page }, info) => {
    await page.goto('/account/profile');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount%2Fprofile/);
    await page.screenshot({ path: shot('login', info.project.name), fullPage: true });

    await page.getByLabel('Email').fill(DEMO.client);
    await page.getByLabel('Пароль', { exact: true }).fill(DEMO_PASSWORD);
    // «Показать пароль» меняет поле на обычный текст.
    await page.getByRole('button', { name: 'Показать пароль' }).click();
    await expect(page.getByLabel('Пароль', { exact: true })).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();

    await expect(page).toHaveURL(/\/account\/profile$/);
    await expect(page.getByRole('heading', { name: 'Профиль', level: 1 })).toBeVisible();
    // В шапке вместо «Войти» — имя и меню кабинета.
    await expect(page.getByRole('banner').getByRole('link', { name: 'Войти' })).toHaveCount(0);
    await page.getByRole('button', { name: /Меню кабинета/ }).click();
    await page.getByRole('menuitem', { name: 'Выйти' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('banner').getByRole('link', { name: 'Войти' })).toBeVisible();
  });

  test('неверный пароль и блокировка — понятные сообщения', async ({ page }) => {
    await page.goto('/login');
    // Пустая форма: подсказки под полями, запроса нет.
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.getByText('Введите email')).toBeVisible();

    // Ответ сервера подменяется: настоящие неудачные попытки заблокировали бы демо-клиента.
    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill({ status: 401, json: { success: false, code: 401, message: 'Неверный email или пароль', errors: [] } }),
    );
    await page.getByLabel('Email').fill('someone@example.com');
    await page.getByLabel('Пароль', { exact: true }).fill('wrong-pass1');
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Email или пароль не подходят');

    await page.unroute('**/api/v1/auth/login');
    await page.route('**/api/v1/auth/login', (route) =>
      route.fulfill({ status: 401, json: { success: false, code: 401, message: 'Слишком много неудачных попыток. Попробуйте через 15 минут', errors: [] } }),
    );
    await page.getByRole('button', { name: 'Войти', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Вход откроется через 15 минут');
    await page.getByRole('link', { name: 'Восстановить пароль' }).click();
    await expect(page).toHaveURL(/\/forgot-password\?email=someone%40example.com/);
    await expect(page.getByLabel('Email')).toHaveValue('someone@example.com');
  });

  test('клиент в панели сотрудника видит «Нет доступа»', async ({ page }) => {
    await signIn(page, DEMO.client);
    await page.goto('/staff');
    await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible();
    await page.getByRole('link', { name: 'Мой кабинет' }).click();
    await expect(page).toHaveURL(/\/account\/bookings$/);
  });
});

test.describe('Регистрация Э-1.9 и Э-1.10', () => {
  test('клиент: подсказки пароля, ошибки сервера и возврат к брони', async ({ page }, info) => {
    const returnTo = '/tours/40000000-0000-0000-0000-000000000001';
    await page.goto(`/register?returnTo=${encodeURIComponent(returnTo)}`);
    const password = page.getByLabel('Пароль', { exact: true });
    await password.fill('abc');
    const hints = page.getByRole('list').filter({ hasText: 'Не короче 8 символов' });
    await expect(hints).toContainText('Не короче 8 символовещё нет');
    await password.fill('abcdefg1');
    await expect(hints).toContainText('Не короче 8 символоввыполнено');
    await expect(hints).toContainText('Есть цифравыполнено');

    await page.getByLabel('Фамилия').fill('Рахимов');
    await page.getByLabel('Имя', { exact: true }).fill('Фаррух');
    await page.getByLabel('Дата рождения').fill('1990-05-14');
    await page.getByLabel('Телефон', { exact: true }).fill('931234567');
    await page.getByLabel('Email').fill('farrukh@example.com');
    await page.screenshot({ path: shot('register', info.project.name), fullPage: true });

    // Новые пользователи не создаются в базе разработчика: ответы сервера подменяются.
    await page.route('**/api/v1/auth/register', (route) =>
      route.fulfill({ status: 400, json: { success: false, code: 400, message: 'Ошибка регистрации', errors: ['Пользователь с таким email уже зарегистрирован'] } }),
    );
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
    await expect(page.getByRole('alert')).toContainText('Пользователь с таким email уже зарегистрирован');

    const demo = await loginResult(page.request, DEMO.client);
    let body: Record<string, unknown> = {};
    await page.unroute('**/api/v1/auth/register');
    await page.route('**/api/v1/auth/register', async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Создано', data: demo, errors: [] } });
    });
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();
    await expect(page).toHaveURL(new RegExp(`${returnTo}$`));
    // Телефон уходит в международном виде, роль в запросе не передаётся (ФТ-1.8).
    expect(body).toMatchObject({ lastName: 'Рахимов', firstName: 'Фаррух', birthDate: '1990-05-14', phone: '+992931234567', middleName: null });
    expect(body).not.toHaveProperty('role');
    await expect(page.getByRole('link', { name: 'Забронировать' })).toHaveAttribute('href', /^\/book\/tour\//);
  });

  test('партнёр: тип, регион и экран «Заявка на проверке»', async ({ page }, info) => {
    await page.goto('/partners/join');
    await page.getByText('Гостевой дом', { exact: true }).click();
    await expect(page.getByLabel('Название')).toBeVisible();
    await page.getByLabel('Название').fill('Дом у озера');
    await page.getByLabel('Контактное лицо').fill('Шарипова Мадина');
    await page.getByLabel('Телефон', { exact: true }).fill('937654321');
    await page.getByLabel('Основной регион').click();
    await page.getByRole('listbox').getByRole('option', { name: 'Искандеркуль', exact: true }).click();
    await page.getByLabel('Email').fill('lake-house@example.com');
    await page.getByLabel('Пароль', { exact: true }).fill('lakehouse7');
    await page.screenshot({ path: shot('partner', info.project.name), fullPage: true });

    const demo = await loginResult(page.request, DEMO.partner);
    let body: Record<string, unknown> = {};
    await page.route('**/api/v1/auth/register-partner', async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({ status: 201, json: { success: true, code: 201, message: 'Создано', data: demo, errors: [] } });
    });
    await page.getByRole('button', { name: 'Отправить заявку' }).click();
    await expect(page.getByRole('heading', { name: 'Заявка на проверке' })).toBeVisible();
    expect(body).toMatchObject({ type: 'GuesthouseOwner', companyName: 'Дом у озера', phone: '+992937654321', payoutDetails: null });
    expect(body.destinationId).toMatch(/^[0-9a-f-]{36}$/);
    await page.screenshot({ path: shot('pending', info.project.name), fullPage: true });
  });
});

test.describe('Пароль Э-1.11', () => {
  test('«Забыли пароль» отвечает одинаково для любого email', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill('nobody-here@example.com');
    await page.getByRole('button', { name: 'Прислать ссылку' }).click();
    await expect(page.getByRole('status')).toContainText('Если nobody-here@example.com зарегистрирован');
  });

  test('устаревшая ссылка сброса предлагает прислать новую', async ({ page }, info) => {
    await page.goto('/reset-password?email=nobody-here%40example.com&token=c3RhbGU');
    await expect(page.getByText('Для аккаунта nobody-here@example.com.')).toBeVisible();
    await page.getByLabel('Пароль', { exact: true }).fill('newpass12');
    await page.getByLabel('Повторите пароль').fill('newpass13');
    await page.getByRole('button', { name: 'Сохранить пароль' }).click();
    await expect(page.getByText('Пароли не совпадают')).toBeVisible();
    await page.getByLabel('Повторите пароль').fill('newpass12');
    await page.screenshot({ path: shot('reset', info.project.name), fullPage: true });
    await page.getByRole('button', { name: 'Сохранить пароль' }).click();
    await expect(page.getByRole('alert')).toContainText('Ссылка устарела');
    await page.getByRole('link', { name: 'Прислать новую ссылку' }).click();
    await expect(page).toHaveURL(/\/forgot-password\?email=nobody-here%40example.com/);
  });

  test('ссылка без токена сразу говорит, что она неполная', async ({ page }) => {
    await page.goto('/reset-password');
    await expect(page.getByRole('alert')).toContainText('скопирована не полностью');
  });
});

test('Профиль Э-2.5: ФИО, телефон, язык писем и валюта уходят на сервер', async ({ page }, info) => {
  await signIn(page, DEMO.client);
  // Ответ на сохранение подменяется: тест не меняет демо-клиента в базе разработчика.
  let body: Record<string, unknown> = {};
  await page.route('**/api/v1/auth/me', async (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    body = route.request().postDataJSON();
    await route.fulfill({ status: 200, json: { success: true, code: 200, message: 'Успешно', data: body, errors: [] } });
  });
  const { user } = await loginResult(page.request, DEMO.client);
  await page.goto('/account/profile');
  await expect(page.getByText(user.fullName, { exact: true })).toBeVisible();
  await page.getByLabel('Имя', { exact: true }).fill('Новое имя');
  await page.getByLabel('Телефон', { exact: true }).fill('+992 90 123 4567');
  await page.getByLabel('Язык писем').click();
  await page.getByRole('listbox').locator('[data-value="en"]').click();
  await page.getByLabel('Валюта в кабинете и письмах').click();
  await page.getByRole('listbox').locator('[data-value="EUR"]').click();
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено');
  expect(body).toMatchObject({ firstName: 'Новое имя', phone: '+992 90 123 4567', preferredLanguage: 'en', displayCurrency: 'EUR' });
  // Валюта сайта тоже переключилась — цены в шапке и карточках в евро.
  await expect(page.getByRole('button', { name: /Валюта цен: евро/ })).toBeVisible();
  await page.screenshot({ path: shot('profile', info.project.name), fullPage: true });
});

test('Профиль Э-2.5: таджикский язык писем сохраняется отдельно от языка сайта', async ({ page }) => {
  await signIn(page, DEMO.client);
  let body: Record<string, unknown> = {};
  await page.route('**/api/v1/auth/me', async (route) => {
    if (route.request().method() !== 'PUT') return route.fallback();
    body = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, code: 200, message: 'Успешно', data: body } });
  });
  await page.goto('/account/profile');
  await page.getByLabel('Язык писем').click();
  await page.getByRole('listbox').locator('[data-value="tg"]').click();
  await page.getByRole('button', { name: 'Сохранить' }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено');
  expect(body.preferredLanguage).toBe('tg');
});

test('Профиль Э-2.5: смена пароля требует текущий пароль и подтверждение', async ({ page }) => {
  await signIn(page, DEMO.client);
  let body: Record<string, unknown> = {};
  await page.route('**/api/v1/auth/change-password', async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ status: 200, json: { success: true, code: 200, message: 'Пароль изменён', errors: [] } });
  });
  await page.goto('/account/profile');
  await expect(page.getByLabel('Текущий пароль')).toBeHidden();
  await page.getByRole('button', { name: 'Сменить пароль' }).click();
  await page.getByLabel('Текущий пароль').fill('old-password');
  await page.getByLabel('Новый пароль', { exact: true }).fill('new-password1');
  await page.getByLabel('Повторите новый пароль').fill('different1');
  await expect(page.getByText('Пароли не совпадают')).toBeVisible();
  await page.getByLabel('Повторите новый пароль').fill('new-password1');
  await page.getByRole('button', { name: 'Сменить пароль' }).click();
  await expect(page.getByText('Пароль изменён')).toBeVisible();
  expect(body).toEqual({ currentPassword: 'old-password', newPassword: 'new-password1' });
});

test('Короткая подпись TJ и загрузка страницы входа на сохранённом языке', async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 800 });
  await page.goto('/login');
  const header = page.locator('header').first();
  await header.getByText('RU', { exact: true }).click();
  await page.getByRole('menuitemradio', { name: /Тоҷикӣ/ }).click();
  await expect(header.getByText('TJ', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'tg');
  await expect(page.locator('input[type="password"]')).toBeVisible();
  await header.getByText('TJ', { exact: true }).click();
  await page.getByRole('menuitemradio', { name: /English/ }).click();
  await expect(header.getByText('EN', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('input[type="password"]')).toBeVisible();
});
