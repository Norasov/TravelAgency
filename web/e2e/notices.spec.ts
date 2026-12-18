import path from 'node:path';
import { expect, test } from '@playwright/test';
import { DEMO, loginResult } from './session';

const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');

/** Ф-9, ТЗ 8.1: за 5 минут до конца срока токена сотрудник видит предупреждение. Часы браузера переводятся вперёд. */
test('предупреждение о конце сессии в панели сотрудника', async ({ page }, info) => {
  const { token } = await loginResult(page.request, DEMO.manager);
  const exp = (JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as { exp: number }).exp * 1000;
  await page.clock.install({ time: exp - 3 * 60_000 });
  await page.addInitScript((t) => localStorage.setItem('ta.token', t), token);
  await page.goto('/staff');
  await expect(page.getByRole('alert').filter({ hasText: 'сессия закончится' })).toHaveText('Через 3 минуты сессия закончится. Сохраните изменения — потом нужно будет войти снова.');
  await page.screenshot({ path: path.join(SHOTS, `f9-session-${info.project.name.replace('chrome-', '')}.png`) });
});

test('за полчаса до конца сессии предупреждения нет', async ({ page }) => {
  const { token } = await loginResult(page.request, DEMO.manager);
  const exp = (JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as { exp: number }).exp * 1000;
  await page.clock.install({ time: exp - 30 * 60_000 });
  await page.addInitScript((t) => localStorage.setItem('ta.token', t), token);
  await page.goto('/staff');
  await expect(page.getByRole('navigation', { name: 'Панель сотрудника' })).toBeVisible();
  await expect(page.getByRole('alert').filter({ hasText: 'сессия закончится' })).toHaveCount(0);
});
