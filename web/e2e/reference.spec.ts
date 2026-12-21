import { expect, test } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..', '..');

test('эталон главной', async ({ page }) => {
  const external: string[] = [];
  await page.route(/^https?:/, route => {
    external.push(route.request().url());
    return route.abort();
  });
  await test.step('Загрузка локального макета Stitch 01', async () => {
    await page.goto(pathToFileURL(path.join(root, 'design-stitch', 'Lake-01.html')).href);
    await expect(page.locator('h1')).toHaveCSS('font-size', '64px');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 27, 50)');
    await expect(page.locator('img')).toHaveCount(8);
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.images, image => image.decode()));
      await document.fonts.ready;
    });
    expect(external).toEqual([]);
  });
  await page.screenshot({ path: path.join(root, 'docs', 'screenshots', 'home-reference-1440.png'), fullPage: true });
});
