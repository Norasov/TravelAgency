import { defineConfig, devices } from '@playwright/test';

// Сайт только для компьютера: проверяем на 1280 и 1440 px (ТЗ 10.2). Chrome — установленный в системе.
export default defineConfig({
  testDir: './e2e',
  outputDir: './e2e/.results',
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'ru-RU',
    timezoneId: 'Asia/Dushanbe',
  },
  projects: [
    { name: 'chrome-1440', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'chrome-1280', use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 720 } } },
  ],
});
