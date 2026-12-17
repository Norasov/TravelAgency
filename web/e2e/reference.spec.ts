import { test } from '@playwright/test';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..', '..');

// Снимок эталона design-stitch/Home-Desktop.html на 1440 px для сравнения «эталон / наш» (ТЗ 11.0).
test('эталон главной', async ({ page }, info) => {
  test.skip(info.project.name !== 'chrome-1440', 'Эталон сравнивается только на 1440 px');
  await page.goto(pathToFileURL(path.join(root, 'design-stitch', 'Home-Desktop.html')).href);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, 'docs', 'screenshots', 'home-reference-1440.png'), fullPage: true });
});
