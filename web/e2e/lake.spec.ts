import { test, expect } from '@playwright/test';

test('Избранное: запомнить тур после обновления и убрать', async ({ page }) => {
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

test('Вход и регистрация сохраняют фон и паузу', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Остановить анимацию' }).click();
  const scene = await page.locator('.lake-scene').elementHandle();
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click();
  await expect(page).toHaveURL(/register/);
  expect(await scene?.evaluate((el) => el.isConnected)).toBe(true);
  await expect(page.getByRole('button', { name: 'Включить анимацию' })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.lake-pause')).toBeHidden();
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
