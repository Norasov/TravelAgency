import { DEMO, signIn } from './session';
import { test, expect } from '@playwright/test';

test('Избранное: запомнить тур после обновления и убрать', async ({ page }) => {
  await signIn(page, DEMO.client);
  await page.goto('/');
  const item = page.locator('#weekend article').first();
  const title = await item.getByRole('heading').innerText();
  await item.getByRole('button', { name: /Избранное/ }).click();
  await page.getByRole('banner').getByRole('link', { name: 'Избранное' }).click();
  await expect(page).toHaveURL(/favorites/);
  await page.reload();
  const saved = page.locator('article').filter({ hasText: title });
  await expect(saved).toHaveCount(1);
  await saved.getByRole('button', { name: /Избранное/ }).click();
  await expect(page.locator('article')).toHaveCount(0);
});

test('Вход и регистрация сохраняют фон без кнопки воспроизведения', async ({ page }) => {
  await page.goto('/login');
  await expect(page.locator('.lake-scene div')).toHaveCSS('animation-iteration-count', '1');
  const scene = await page.locator('.lake-scene').elementHandle();
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click();
  await expect(page).toHaveURL(/register/);
  expect(await scene?.evaluate((el) => el.isConnected)).toBe(true);
  await expect(page.locator('.lake-pause')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.lake-scene div')).toHaveCSS('animation-name', 'none');
});

test('Каждая остановка Памира открывает свой снимок', async ({ page }) => {
  await page.goto('/');
  const images = new Set<string>();
  for (const name of ['Душанбе', 'Хорог', 'Мургаб', 'Ак-Байтал']) {
    await page
      .locator('.pamir')
      .getByRole('button', { name: new RegExp(name) })
      .click();
    const img = page.locator('.pamir-stop img');
    await expect(page.locator('.pamir-stop strong')).toHaveText(name);
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    images.add(await img.evaluate((el) => (el as HTMLImageElement).src));
  }
  expect(images.size).toBe(4);
});

test('Обзор клиента открывается из кабинета и ведёт в избранное', async ({ page }) => {
  await signIn(page, DEMO.client);
  await page.goto('/account/bookings');
  await page.getByRole('link', { name: 'Обзор', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('С возвращением');
  await page
    .getByRole('main')
    .getByRole('link', { name: /Избранное/ })
    .first()
    .click();
  await expect(page).toHaveURL(/favorites/);
});
test('Главная — одинаковые ряды, компактная форма и дата', async ({ page }) => {
  await page.goto('/');
  await page.locator('#custom-route').scrollIntoViewIfNeeded();
  const form = page.locator('.trip-form');
  await expect(form).toBeVisible();
  await expect(form.locator('textarea')).toBeHidden();
  await expect(form.locator('input[name=name]').locator('..')).toHaveCSS('height', '48px');
  await expect(page.locator('.booking-steps li')).toHaveCount(3);
  const width = async (id: string) =>
    page
      .locator(id + ' article')
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
  expect(Math.abs((await width('#guesthouses')) - (await width('#weekend')))).toBeLessThan(2);
  await form.getByRole('button', { name: /Даты/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('Поиск и режимы каталога', async ({ page }) => {
  await page.goto('/tours');
  const search = page.locator('.discovery input');
  await search.fill('Исканд');
  await page.locator('.place-hints button').first().click();
  await expect(page).toHaveURL(/destination=/);
  await expect(page.locator('main article').first()).toContainText(/Исканд/);
  await page.locator('header.lake-header nav a[href="/stays"]').click();
  await expect(page).toHaveURL(/stays/);
  await expect(page.locator('main article').first()).toBeVisible();
});

test('Поле гостей без системных стрелок, сведения об авторах на странице о нас', async ({ page }) => {
  await page.goto('/');
  await page.locator('#custom-route').scrollIntoViewIfNeeded();
  const guests = page.locator('.trip-form input[name="guests"]');
  await guests.focus();
  await expect(guests).toHaveCSS('appearance', 'textfield');
  await guests.fill('6');
  await guests.press('ArrowUp');
  await expect(guests).toHaveValue('7');
  await expect(page.locator('.site-foot')).toBeVisible();
  await expect(page.locator('.site-foot a[href="/lake/credits.txt"]')).toHaveCount(0);
  await page.goto('/about');
  await expect(page.locator('main a[href="/lake/credits.txt"]')).toBeVisible();
});

test('Гостям недоступны избранное и кнопки сохранения', async ({ page }) => {
  for (const path of ['/', '/tours', '/stays']) {
    await page.goto(path);
    await expect(page.locator('main article').first()).toBeVisible();
    await expect(page.locator('a[href="/favorites"], .favorite')).toHaveCount(0);
    if (path === '/') continue;
    await page.locator('main article').first().getByRole('link').first().click();
    await expect(page).toHaveURL(new RegExp(path + '/'));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('a[href="/favorites"], .favorite')).toHaveCount(0);
  }
  await page.goto('/favorites');
  await expect(page).toHaveURL(/login\?returnTo=%2Ffavorites/);
  await expect(page.locator('.saved-list')).toHaveCount(0);
});

test('Навигация между каталогами есть только в шапке', async ({ page }) => {
  for (const route of ['/tours', '/weekend', '/stays']) {
    await page.goto(route);
    await expect(page.locator('main .discovery input')).toBeVisible();
    await expect(page.locator('main .discovery-head nav')).toHaveCount(0);
    for (const path of ['/tours', '/weekend', '/stays']) {
      await expect(page.locator('header.lake-header nav a[href="' + path + '"]')).toBeVisible();
    }
  }
});
