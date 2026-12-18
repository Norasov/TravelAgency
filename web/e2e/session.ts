import type { APIRequestContext, Page } from '@playwright/test';

/** Демо-пользователи из README; пароль — Seed:DemoPassword (по умолчанию Demo12345). */
export const DEMO = {
  client: 'client@travelagency.tj',
  manager: 'manager@travelagency.tj',
  partner: 'partner@travelagency.tj',
  /** Хозяин гостевых домов с бронями и выплатой (DomesticDemoSeeder). */
  host: 'gh1@travelagency.tj',
  /** Партнёр, чья заявка ещё на проверке. */
  pendingPartner: 'gh3@travelagency.tj',
} as const;
export const DEMO_PASSWORD = process.env.E2E_DEMO_PASSWORD ?? 'Demo12345';

const cache = new Map<string, unknown>();

/** Вход через API: ответ POST /auth/login (токен и пользователь). Один раз на процесс для каждого email. */
export async function loginResult(request: APIRequestContext, email: string) {
  if (!cache.has(email)) {
    const res = await request.post('/api/v1/auth/login', { data: { email, password: DEMO_PASSWORD } });
    if (!res.ok()) throw new Error(`Демо-вход ${email} не удался: ${res.status()}`);
    cache.set(email, (await res.json()).data);
  }
  return cache.get(email) as { token: string; expiresAt: string; user: { fullName: string; email: string; roles: string[] } };
}

/** Страница откроется уже «вошедшей»: токен кладётся в localStorage до загрузки сайта. */
export async function signIn(page: Page, email: string) {
  const { token } = await loginResult(page.request, email);
  await page.addInitScript((t) => localStorage.setItem('ta.token', t), token);
}
