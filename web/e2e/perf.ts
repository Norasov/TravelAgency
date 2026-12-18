/**
 * Замер скорости собранного сайта (ТЗ 8.2): LCP, CLS и вес страницы при интернете 10 Мбит/с.
 * Запуск: `npm run build && npx vite preview --port 4173`, затем `node --experimental-strip-types e2e/perf.ts`.
 */
import { chromium } from '@playwright/test';

const BASE = process.env.PERF_URL ?? 'http://localhost:4173';
const PAGES = ['/', '/tours', '/tours/40000000-0000-0000-0000-000000000001', '/stays'];

const browser = await chromium.launch({ channel: 'chrome' });
const rows: Record<string, string | number>[] = [];
for (const url of PAGES) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  // 10 Мбит/с и 40 мс задержки — «ноутбук при интернете 10 Мбит/с» из ТЗ.
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: (10 * 1024 * 1024) / 8, uploadThroughput: (5 * 1024 * 1024) / 8 });
  let bytes = 0;
  let js = 0;
  cdp.on('Network.loadingFinished', (e) => (bytes += e.encodedDataLength));
  const types = new Map<string, string>();
  cdp.on('Network.responseReceived', (e) => types.set(e.requestId, e.type));
  cdp.on('Network.loadingFinished', (e) => {
    if (types.get(e.requestId) === 'Script') js += e.encodedDataLength;
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: number; __cls: number };
    w.__lcp = 0;
    w.__cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.__lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) w.__cls += shift.value;
      }),
    ).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const m = await page.evaluate(() => {
    const w = window as unknown as { __lcp: number; __cls: number };
    return { __lcp: w.__lcp, __cls: w.__cls };
  });
  rows.push({ page: url, 'LCP, с': (m.__lcp / 1000).toFixed(2), CLS: m.__cls.toFixed(3), 'всего, КБ': Math.round(bytes / 1024), 'JS, КБ': Math.round(js / 1024) });
  await context.close();
}
await browser.close();
console.table(rows);
