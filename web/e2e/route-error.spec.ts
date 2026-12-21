import { expect, test } from '@playwright/test';

// Код страницы не скачался (нет сети или после выкладки): сайт перезагружает адрес, а не показывает английскую заглушку.
test('сбой загрузки страницы входа: перезагрузка, затем понятная ошибка', async ({ page }) => {
  await page.goto('/tours');
  await page.locator('a[href^="/tours/"]').first().click();
  const button = page.getByRole('link', { name: 'Войти и забронировать' });
  await expect(button).toBeVisible();

  let failures = 0;
  await page.route(/LoginPage/, (route) => {
    failures += 1;
    return failures === 1 ? route.abort() : route.continue();
  });
  await button.click();
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await expect(page.getByRole('heading', { name: 'С возвращением!' })).toBeVisible();
  expect(failures).toBeGreaterThanOrEqual(2);

  // Повторный сбой сразу после перезагрузки: вместо цикла — ошибка с кнопкой «Повторить».
  await page.unroute(/LoginPage/);
  await page.route(/LoginPage/, (route) => route.abort());
  await page.goto('/tours');
  await page.locator('a[href^="/tours/"]').first().click();
  await page.getByRole('link', { name: 'Войти и забронировать' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Повторить' })).toBeVisible();
  await expect(page.getByText('Unexpected Application Error')).toHaveCount(0);
});
