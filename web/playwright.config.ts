import { defineConfig, devices } from '@playwright/test';

// Сайт для компьютера, от 1024 до 1920 px (ТЗ 1.2, 10.2). Chrome — установленный в системе.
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
    { name: 'chrome-1440', testIgnore: /widths\.spec/, use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1440, height: 900 } } },
    { name: 'chrome-1280', testIgnore: /widths\.spec/, use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 720 } } },
    // Ширины 1024–1920 px со всеми страницами; размер окна задаёт сам тест.
    { name: 'widths', testMatch: /widths\.spec/, use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  ],
});
