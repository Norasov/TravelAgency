import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { mockAdmin } from './admin';
import { DEMO, loginResult } from './session';

/**
 * Сайт тянется от 1024 до 1920 px без горизонтальной прокрутки (ТЗ фронтенда 1.2, 10.2).
 * Полосы прокрутки видимые, как на Windows (Playwright по умолчанию прячет их ключом --hide-scrollbars):
 * так ловится и классическая ошибка с 100vw, которое на ~17 px шире окна с полосой.
 */
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

export const WIDTHS = [1024, 1093, 1152, 1280, 1366, 1440, 1536, 1920];

// Все адреса из карты экранов (раздел 4): общедоступные, кабинеты и несуществующая страница.
const PAGES = [
  '/',
  '/tours',
  // Тур примера 5.4 из демо-данных: у него отель, два выезда и калькулятор.
  '/tours/40000000-0000-0000-0000-000000000001',
  '/tours/40000000-0000-0000-0000-000000000001?departure=50000000-0000-0000-0000-000000000001&room=10000000-0000-0000-0000-000000000002&children=1',
  '/weekend',
  '/destinations/:first',
  '/stays',
  '/stays?checkIn=:checkIn&checkOut=:checkOut&guests=2',
  '/stays/90000000-0000-0000-0000-000000000001?checkIn=:checkIn&checkOut=:checkOut&guests=3',
  // Бронь гостевого дома: шаг «Проверка» с таблицей штрафов (вход — клиентом).
  '/book/stay/:room?stay=90000000-0000-0000-0000-000000000001&checkIn=:checkIn&checkOut=:checkOut&rooms=2&guests=3&step=2',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/partners/join',
  '/about',
  '/terms',
  '/no-such-page',
  '/account/bookings',
  '/account/bookings?tab=past',
  // Первые демо-брони клиента: тур и гостевой дом.
  '/account/bookings/:tourBooking',
  '/account/bookings/stay/:stayBooking',
  '/account/profile',
  // Бронь тура: шаг «Туристы» на трёх человек (вход — клиентом).
  '/book/tour/50000000-0000-0000-0000-000000000001?tour=40000000-0000-0000-0000-000000000001&adults=2&children=1&step=2',
  '/staff',
  '/staff/clients',
  '/staff/clients/:client',
  '/staff/bookings',
  // Список и карточка брони рядом, форма оплаты.
  '/staff/bookings/:tourBooking',
  '/staff/bookings/new?client=:client&tour=40000000-0000-0000-0000-000000000001&step=2',
  '/staff/stay-bookings/:stayBooking',
  '/staff/tours',
  '/staff/tours/40000000-0000-0000-0000-000000000001',
  '/staff/departures?days=30',
  '/staff/debtors',
  '/staff/stay-occupancy',
  '/partner',
  '/partner/tours',
  '/partner/tours/80000000-0000-0000-0000-000000000010',
  '/partner/stays',
  '/partner/stays/90000000-0000-0000-0000-000000000004',
  '/partner/stays/90000000-0000-0000-0000-000000000004/calendar',
  '/partner/bookings',
  '/partner/payouts',
  '/partner/profile',
  // Панель администратора — последней: подмена роли (e2e/admin.ts) включается на первой её странице.
  '/admin/users',
  '/admin/partners',
  '/admin/moderation?kind=tour&id=80000000-0000-0000-0000-000000000010',
  '/admin/moderation?kind=stay&id=90000000-0000-0000-0000-000000000005',
  '/admin/dictionaries',
  '/admin/dictionaries?tab=hotels',
  '/admin/dictionaries?tab=extra-services',
  '/admin/currencies',
  '/admin/reports?p=year',
  '/admin/payouts?status=all',
];

/** Кабинеты открываются под своей ролью (демо-пользователи из README), остальное — без входа. */
function accountFor(url: string) {
  if (url.startsWith('/account') || url.startsWith('/book/')) return DEMO.client;
  if (url.startsWith('/staff') || url.startsWith('/admin')) return DEMO.manager;
  // Туры — у гида, дома, брони и выплаты — у хозяина гостевых домов.
  if (url.startsWith('/partner/tours')) return DEMO.partner;
  if (url.startsWith('/partner/') || url === '/partner') return DEMO.host;
  return null;
}

const SHOTS = path.join(import.meta.dirname, '.results', 'widths');
const DOCS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');

async function open(page: Page, url: string) {
  await page.goto(url);
  await page.locator('main').first().waitFor();
  if (url === '/') {
    await expect(page.locator('#guesthouses article')).toHaveCount(3);
    // Форма «Свой маршрут» грузится, когда до неё долистали: ширину проверяем вместе с ней.
    // Без текста: шапку проверяют и на таджикском, и на английском.
    await page.locator('#custom-route').scrollIntoViewIfNeeded();
    await expect(page.locator('#custom-route form')).toBeVisible();
  }
  // Каталог, карточка тура и калькулятор догружают данные — ждём, пока запросы закончатся.
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
}

/** Ширина документа и элементы, которые выходят за правый край окна. */
function overflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const offenders: string[] = [];
    for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > doc.clientWidth + 0.5) {
        // Элемент внутри обрезающего или прокручиваемого блока страницу не расширяет.
        let clipped = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (getComputedStyle(p).overflowX !== 'visible') {
            clipped = true;
            break;
          }
        }
        if (!clipped) offenders.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} → ${Math.round(r.right)}`);
      }
    }
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders: offenders.slice(0, 5) };
  });
}

for (const width of WIDTHS) {
  test(`без горизонтальной прокрутки на ${width} px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: 900 });
    fs.mkdirSync(SHOTS, { recursive: true });

    // Направление берём из API: его id в демо-данных разный на каждой базе.
    const destinations = await (await page.request.get('/api/v1/destinations')).json();
    const firstDestination = destinations.data[0].id as string;
    // Брони и комнаты тоже: после пересоздания базы их id другие.
    const auth = { headers: { Authorization: `Bearer ${(await loginResult(page.request, DEMO.client)).token}` } };
    const tourBooking = (await (await page.request.get('/api/v1/bookings/my', auth)).json()).data[0].id as string;
    const stayBooking = (await (await page.request.get('/api/v1/guesthouse-bookings/my', auth)).json()).data[0].id as string;
    const room = (await (await page.request.get('/api/v1/guesthouses/90000000-0000-0000-0000-000000000001')).json()).data.rooms[1].id as string;
    const staffAuth = { headers: { Authorization: `Bearer ${(await loginResult(page.request, DEMO.manager)).token}` } };
    const client = (await (await page.request.get('/api/v1/clients', staffAuth)).json()).data[0].id as string;
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const values: Record<string, string> = { first: firstDestination, client, tourBooking, stayBooking, room, checkIn: day(30), checkOut: day(33) };

    let adminMocked = false;
    for (const template of PAGES) {
      const url = template.replace(/:(first|tourBooking|stayBooking|room|checkIn|checkOut)\b/g, (_, k: string) => values[k]);
      const account = accountFor(url);
      if (url.startsWith('/admin') && !adminMocked) {
        await mockAdmin(page);
        adminMocked = true;
      }
      const token = account ? (await loginResult(page.request, account)).token : null;
      if (page.url().startsWith('http')) {
        await page.evaluate((t) => (t ? localStorage.setItem('ta.token', t) : localStorage.removeItem('ta.token')), token);
      }
      await open(page, url);
      if (account && !url.startsWith('/book/')) await expect(page.getByRole('navigation', { name: /кабинет|Панель|партнёр/i })).toBeVisible();
      const o = await overflow(page);
      expect.soft(o.scrollWidth, `${url} на ${width} px: ${o.offenders.join('; ')}`).toBeLessThanOrEqual(o.clientWidth);

      const name = url === '/' ? 'home' : template.slice(1).replace(/[/?&=:]/g, '_').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id').slice(0, 60);
      const file = path.join(SHOTS, `${name}-${width}.png`);
      await page.screenshot({ path: file, fullPage: true });
      if (url === '/' && [1024, 1280, 1920].includes(width)) fs.copyFileSync(file, path.join(DOCS, `home-${width}.png`));
    }
  });
}

/** Шапка в одну строку и «Найти поездку» внутри строки поиска — на всех языках и на самых узких ширинах. */
for (const language of ['ru', 'tg', 'en'] as const) {
  for (const width of [1024, 1093]) {
    test(`шапка и поиск помещаются: ${language}, ${width} px`, async ({ page }) => {
      await page.addInitScript((lang) => {
        const currency = lang === 'en' ? 'USD' : 'TJS';
        localStorage.setItem('ta.prefs', JSON.stringify({ state: { language: lang, currency, currencyManual: false }, version: 1 }));
      }, language);
      await page.setViewportSize({ width, height: 900 });
      await open(page, '/');
      await expect(page.locator('html')).toHaveAttribute('lang', language);

      const layout = await page.evaluate(() => {
        const header = document.querySelector('header')!;
        // Число строк у каждого видимого текста шапки: перенесённый текст даёт больше одного прямоугольника.
        const lines: Array<{ text: string; lines: number }> = [];
        const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent?.trim() || !n.parentElement?.offsetWidth) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          lines.push({ text: n.textContent.trim(), lines: range.getClientRects().length });
        }
        const form = document.querySelector('form[role="search"]')!.getBoundingClientRect();
        const submit = document.querySelector('form[role="search"] button[type="submit"]')!.getBoundingClientRect();
        return {
          headerHeight: header.getBoundingClientRect().height,
          wrapped: lines.filter((l) => l.lines > 1),
          submitInside: submit.right <= form.right + 0.5 && submit.left >= form.left,
          scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      expect(layout.wrapped).toEqual([]);
      expect(layout.headerHeight).toBeLessThanOrEqual(81);
      expect(layout.submitInside).toBe(true);
      expect(layout.scroll).toBeLessThanOrEqual(0);
    });
  }
}
