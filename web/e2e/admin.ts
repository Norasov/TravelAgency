import type { Page, Route } from '@playwright/test';
import { DEMO, signIn } from './session';

/**
 * Панель администратора без пароля администратора (он секрет и в тестах не нужен): входим менеджером,
 * а ответ /auth/me и закрытые для менеджера списки подменяем в браузере. Всё, что менеджеру можно читать
 * (справочники, курсы, туры и дома на проверке), приходит из настоящего API.
 */
const paged = <T>(all: T[], route: Route) => {
  const url = new URL(route.request().url());
  const size = Number(url.searchParams.get('PageSize') ?? 20);
  const page = Number(url.searchParams.get('PageNumber') ?? 1);
  return route.fulfill({
    json: { success: true, code: 200, message: 'Успешно', data: all.slice((page - 1) * size, page * size), pageNumber: page, pageSize: size, totalRecords: all.length, totalPages: Math.max(1, Math.ceil(all.length / size)) },
  });
};
const ok = (data: unknown) => ({ json: { success: true, code: 200, message: 'Успешно', data } });

export const USERS = [
  { id: 'a0000000-0000-0000-0000-000000000001', email: 'admin@travelagency.tj', fullName: 'Рахимов Фаррух', phoneNumber: '+992 93 100 0001', isActive: true, createdAt: '2026-01-10T08:00:00Z', roles: ['Admin'] },
  { id: 'a0000000-0000-0000-0000-000000000002', email: 'manager@travelagency.tj', fullName: 'Назарова Мадина', phoneNumber: '+992 93 100 0002', isActive: true, createdAt: '2026-02-03T08:00:00Z', roles: ['Manager'] },
  { id: 'a0000000-0000-0000-0000-000000000003', email: 'sharipov@travelagency.tj', fullName: 'Шарипов Далер', phoneNumber: null, isActive: false, createdAt: '2026-03-15T08:00:00Z', roles: ['Manager'] },
  { id: 'a0000000-0000-0000-0000-000000000004', email: 'client@travelagency.tj', fullName: 'Каримова Нигина', phoneNumber: '+992 90 110 4729', isActive: true, createdAt: '2026-05-20T08:00:00Z', roles: ['Client'] },
];

export const PARTNERS = [
  { id: 'b0000000-0000-0000-0000-000000000001', userId: 'u1', email: 'gh3@travelagency.tj', fullName: 'Мамадназаров Алишер', type: 'GuesthouseOwner', companyName: 'Мургаб Хаус', phone: '+992 93 555 0103', destinationId: null, destinationName: 'Мургаб', commissionPercent: 0, status: 'Pending', payoutDetails: 'Амонатбонк, карта 4444 •••• 0103', createdAt: '2026-12-12T09:30:00Z', toursCount: 0 },
  { id: 'b0000000-0000-0000-0000-000000000002', userId: 'u2', email: 'guide3@travelagency.tj', fullName: 'Одинаев Сухроб', type: 'Guide', companyName: 'Фанские тропы', phone: '+992 93 555 0201', destinationId: null, destinationName: 'Искандеркуль', commissionPercent: 0, status: 'Pending', payoutDetails: null, createdAt: '2026-12-15T11:00:00Z', toursCount: 0 },
  { id: 'b0000000-0000-0000-0000-000000000003', userId: 'u3', email: 'gh1@travelagency.tj', fullName: 'Шохин Давлатов', type: 'GuesthouseOwner', companyName: 'Гостевые дома Памира', phone: '+992 93 123 4501', destinationId: null, destinationName: 'Хорог', commissionPercent: 10, status: 'Approved', payoutDetails: 'Эсхата, счёт 2020 8000 0000 1234', createdAt: '2026-03-01T09:00:00Z', toursCount: 0 },
  { id: 'b0000000-0000-0000-0000-000000000004', userId: 'u4', email: 'partner@travelagency.tj', fullName: 'Бахтиёр Саидов', type: 'Guide', companyName: 'Горный гид', phone: '+992 93 555 0401', destinationId: null, destinationName: 'Душанбе', commissionPercent: 12.5, status: 'Approved', payoutDetails: 'Душанбе Сити, карта 5555 •••• 0401', createdAt: '2026-02-11T09:00:00Z', toursCount: 3 },
  { id: 'b0000000-0000-0000-0000-000000000005', userId: 'u5', email: 'old@travel.tj', fullName: 'Иванов Пётр', type: 'TourOperator', companyName: 'Старый оператор', phone: '+992 93 555 0501', destinationId: null, destinationName: null, commissionPercent: 15, status: 'Blocked', payoutDetails: null, createdAt: '2025-11-02T09:00:00Z', toursCount: 2 },
];

export const PAYOUTS = [
  { id: 'c0000000-0000-0000-0000-000000000001', partnerId: PARTNERS[3].id, partnerName: 'Горный гид', periodFrom: '2026-11-01', periodTo: '2026-11-30', bookingsCount: 6, grossAmount: 9800, commissionAmount: 1225, payoutAmount: 8575, status: 'Pending', createdAt: '2026-12-01T03:00:00Z', paidAt: null, payoutDetails: 'Душанбе Сити, карта 5555 •••• 0401' },
  { id: 'c0000000-0000-0000-0000-000000000002', partnerId: PARTNERS[2].id, partnerName: 'Гостевые дома Памира', periodFrom: '2026-11-01', periodTo: '2026-11-30', bookingsCount: 7, grossAmount: 4958, commissionAmount: 496, payoutAmount: 4462, status: 'Paid', createdAt: '2026-12-01T03:00:00Z', paidAt: '2026-12-03T10:15:00Z', payoutDetails: 'Эсхата, счёт 2020 8000 0000 1234' },
];

const MONTHS = [
  [2026, 1, 82_400, 41, 318_000, 52],
  [2026, 2, 64_100, 33, 287_500, 47],
  [2026, 3, 118_900, 58, 402_300, 66],
  [2026, 4, 156_200, 77, 451_800, 71],
  [2026, 5, 241_700, 119, 520_400, 83],
  [2026, 6, 312_500, 154, 688_900, 104],
  [2026, 7, 356_800, 171, 742_100, 112],
  [2026, 8, 338_400, 162, 701_600, 108],
  [2026, 9, 214_300, 103, 512_700, 80],
  [2026, 10, 132_600, 64, 433_200, 69],
  [2026, 11, 91_800, 45, 398_500, 61],
  [2026, 12, 70_200, 34, 455_900, 72],
].map(([year, month, domesticRevenue, domesticTourists, abroadRevenue, abroadTourists]) => ({ year, month, domesticRevenue, domesticTourists, abroadRevenue, abroadTourists }));

export const REPORTS = {
  sales: { from: '2026-01-01', to: '2026-12-18', bookingsCount: 1284, touristsCount: 2843, revenue: 8_169_300, cancellationsCount: 61, expiredCount: 37, paymentsReceived: 7_420_150, refundsPaid: 186_400, byStatus: [] },
  'top-destinations': {
    from: '2026-01-01',
    to: '2026-12-18',
    destinationsByBookings: [],
    destinationsByRevenue: [
      ['Анталья', 212, 2_418_000],
      ['Дубай', 148, 1_903_500],
      ['Шарм-эль-Шейх', 121, 1_207_800],
      ['Искандеркуль', 268, 642_300],
      ['Хорог', 97, 455_100],
      ['Тбилиси', 64, 398_200],
      ['Варзоб', 188, 301_600],
    ].map(([name, bookingsCount, revenue], i) => ({ id: `d000000${i}-0000-0000-0000-000000000000`, name, bookingsCount, revenue })),
    toursByBookings: [],
    toursByRevenue: [],
  },
  managers: [
    { managerId: 'e0000000-0000-0000-0000-000000000001', fullName: 'Назарова Мадина', email: 'manager@travelagency.tj', bookingsCount: 512, revenue: 3_684_200 },
    { managerId: 'e0000000-0000-0000-0000-000000000002', fullName: 'Шарипов Далер', email: 'sharipov@travelagency.tj', bookingsCount: 402, revenue: 2_771_900 },
    { managerId: 'e0000000-0000-0000-0000-000000000003', fullName: 'Рахимов Фаррух', email: 'admin@travelagency.tj', bookingsCount: 87, revenue: 611_000 },
  ],
  partners: [
    { partnerId: PARTNERS[3].id, companyName: 'Горный гид', type: 'Guide', status: 'Approved', commissionPercent: 12.5, bookingsCount: 64, revenue: 98_400, commissionAmount: 12_300, partnerAmount: 86_100 },
    { partnerId: PARTNERS[2].id, companyName: 'Гостевые дома Памира', type: 'GuesthouseOwner', status: 'Approved', commissionPercent: 10, bookingsCount: 88, revenue: 61_800, commissionAmount: 6_180, partnerAmount: 55_620 },
  ],
  domestic: {
    from: '2026-01-01',
    to: '2026-12-18',
    months: MONTHS,
    domesticRevenue: MONTHS.reduce((s, m) => s + m.domesticRevenue, 0),
    domesticTourists: MONTHS.reduce((s, m) => s + m.domesticTourists, 0),
    abroadRevenue: MONTHS.reduce((s, m) => s + m.abroadRevenue, 0),
    abroadTourists: MONTHS.reduce((s, m) => s + m.abroadTourists, 0),
    clientsCount: 1904,
    foreignClientsCount: 287,
    foreignClientsShare: 15.1,
  },
};

const path = (route: Route) => new URL(route.request().url()).pathname.replace(/^\/api\/v1/, '');
const param = (route: Route, key: string) => new URL(route.request().url()).searchParams.get(key);

/** Делает вошедшего менеджера администратором для интерфейса; закрытые списки отдаёт из подготовленных данных. */
export async function mockAdmin(page: Page) {
  await page.route(
    (url) => url.pathname.startsWith('/api/v1/'),
    async (route) => {
      const p = path(route);
      const get = route.request().method() === 'GET';
      if (p === '/auth/me' && get) {
        const real = await (await route.fetch()).json();
        return route.fulfill({ json: { ...real, data: { ...real.data, roles: ['Admin'] } } });
      }
      if (p === '/users' && get) {
        const q = (param(route, 'Search') ?? '').toLowerCase();
        const role = param(route, 'Role');
        const active = param(route, 'IsActive');
        return paged(
          USERS.filter((u) => (!q || `${u.fullName} ${u.email}`.toLowerCase().includes(q)) && (!role || u.roles.includes(role)) && (active === null || String(u.isActive) === active)),
          route,
        );
      }
      if (p === '/partners' && get) {
        const status = param(route, 'Status');
        return paged(PARTNERS.filter((x) => !status || x.status === status), route);
      }
      // Тест входит менеджером: серверный список доступен только настоящему Admin.
      if (p === '/tours/pending' && get) return paged([
        { id: '80000000-0000-0000-0000-000000000010', title: 'Тур на проверке', partnerName: 'Горный гид', destinationName: 'Искандеркуль', createdAt: '2026-12-18T10:00:00Z' },
      ], route);
      if (p === '/guesthouses/pending' && get) return paged([
        { id: '90000000-0000-0000-0000-000000000005', title: 'Мургаб', partnerName: 'Мургаб Хаус', destinationName: 'Мургаб', createdAt: '2026-12-18T11:00:00Z' },
      ], route);
      if (p === '/payouts' && get) {
        const status = param(route, 'Status');
        return paged(PAYOUTS.filter((x) => !status || x.status === status), route);
      }
      const report = p.match(/^\/reports\/(sales|top-destinations|managers|partners|domestic)$/)?.[1] as keyof typeof REPORTS | undefined;
      if (report && get) return route.fulfill(ok(REPORTS[report]));
      return route.fallback();
    },
  );
}

/** Входит менеджером и открывает ему панель администратора. */
export async function asAdmin(page: Page) {
  await mockAdmin(page);
  await signIn(page, DEMO.manager);
}
