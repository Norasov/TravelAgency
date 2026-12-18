import { expect, test } from '@playwright/test';
import path from 'node:path';

const shots = path.resolve(import.meta.dirname, '..', '..', 'docs', 'screenshots');

test.describe('Главная Э-1.1', () => {
  test.use({ reducedMotion: 'reduce' });

  test('блоки идут в порядке эталона и данные приходят из API', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('От Душанбе до крыши мира');

    const order = await page.locator('main h2').allInnerTexts();
    expect(order.map((s) => s.toLowerCase())).toEqual([
      'профиль высот памирского тракта',
      'на выходные из душанбе',
      'ночёвка у памирской семьи',
      'бронь за три шага',
      'свой маршрут по памиру',
    ]);

    await expect(page.locator('#weekend article')).toHaveCount(3);
    await expect(page.locator('#guesthouses article')).toHaveCount(3);
    // Форма «Свой маршрут» грузится, когда до неё долистали.
    await page.getByRole('heading', { name: 'Свой маршрут по Памиру' }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('button', { name: 'Отправить заявку' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForLoadState('networkidle');

    const width = info.project.use.viewport?.width;
    await page.screenshot({ path: path.join(shots, `home-ours-${width}.png`), fullPage: true });
  });

  test('язык и валюта — две независимые кнопки', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Валюта цен/ }).click();
    await page.getByRole('menuitemradio', { name: /доллар США/ }).click();
    await expect(page.locator('#weekend').getByText(/≈ \$/).first()).toBeVisible();

    await page.getByRole('button', { name: /Язык сайта/ }).click();
    await page.getByRole('menuitemradio', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('button', { name: /Price currency: US dollar/ })).toBeVisible();
  });
});
