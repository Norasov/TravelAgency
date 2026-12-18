import { defineConfig, devices } from '@playwright/test';

// По решению владельца текущая приёмка идёт в Chrome на типичном рабочем экране.
// Сценарий ширин остаётся в e2e/widths.spec.ts для отдельного запуска при необходимости.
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
  ],
});
