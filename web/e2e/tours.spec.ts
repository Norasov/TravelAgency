import path from 'node:path';
import { expect, test } from '@playwright/test';

/** Этап Ф-2: каталог, туры выходного дня, карточка тура с калькулятором, направление. */
const SHOTS = path.join(import.meta.dirname, '..', '..', 'docs', 'screenshots');
const ANTALYA = '40000000-0000-0000-0000-000000000001';
const MARCH_DEPARTURE = '50000000-0000-0000-0000-000000000001';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test.describe('Каталог Э-1.2', () => {
  test('12 карточек на странице, фильтры и страница — в адресе', async ({ page }, info) => {
    await page.goto('/tours');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/каталог туров/i);
    const cards = page.locator('main ul > li article');
    await expect(cards).toHaveCount(12);
    await expect(page.getByRole('status')).toContainText(/Найдено \d+ тур/);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, `f2-catalog-${info.project.name.replace('chrome-', '')}.png`), fullPage: true });

    // Вторая страница — отдельный шаг истории: «Назад» возвращает на первую.
    await page.getByRole('navigation', { name: 'Страницы каталога' }).getByRole('button', { name: 'Страница 2' }).click();
    await expect(page).toHaveURL(/page=2/);
    await page.goBack();
    await expect(page).not.toHaveURL(/page=2/);

    // «Только по Таджикистану» — фильтр в адресе, им можно поделиться.
    await page.getByRole('button',{name:'Фильтры',exact:true}).click();
    await page.getByLabel('Только по Таджикистану').check();
    await expect(page).toHaveURL(/domestic=1/);
    await expect(page.getByRole('status')).toHaveText('Найдено 9 туров');
    await page.reload();
    await page.getByRole('button',{name:'Фильтры',exact:true}).click();
    await expect(page.getByLabel('Только по Таджикистану')).toBeChecked();
    await expect(cards).toHaveCount(9);
  });

  test('строка поиска с главной находит направление', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('Искандер');
    await page.getByRole('button', { name: 'Найти поездку' }).click();
    await expect(page).toHaveURL(/destination=/);
    await page.getByRole('button',{name:'Фильтры',exact:true}).click();
    await expect(page.getByLabel('Направление').locator('..').locator('select')).toHaveValue(/.+/);
    await expect(page.locator('main ul > li article').first()).toContainText('Искандеркуль');
  });

  test('пустой результат предлагает сбросить фильтры', async ({ page }) => {
    await page.goto('/tours?priceTo=1');
    await expect(page.getByRole('heading', { name: 'По этим фильтрам туров нет' })).toBeVisible();
    await page.getByRole('button', { name: 'Сбросить фильтры' }).last().click();
    await expect(page.locator('main ul > li article')).toHaveCount(12);
  });
});

test('Туры выходного дня Э-1.3 — только Таджикистан', async ({ page }, info) => {
  await page.goto('/weekend');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/туры выходного дня/i);
  await expect(page.locator('main ul > li article')).toHaveCount(9);
  await expect(page.getByLabel('Страна')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, `f2-weekend-${info.project.name.replace('chrome-', '')}.png`), fullPage: true });
});

test.describe('Карточка тура Э-1.4', () => {
  test('калькулятор на данных примера 5.4 даёт 1 510 227 и предоплату 453 068', async ({ page }, info) => {
    await page.goto(`/tours/${ANTALYA}`);
    await expect(page.getByText('Оплата только в сомони', { exact: true })).toBeVisible();
    await expect(page.locator('aside')).not.toContainText(/Visa|Mastercard/i);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Анталья, 7 ночей');

    // Выезд в высокий сезон (k = 1,20) за 75 дней, Superior, «всё включено», 2 взрослых и ребёнок, трансфер и страховка.
    await page.getByRole('combobox', { name: 'Выезд', exact: true }).click();
    await page.getByRole('listbox').locator(`[data-value="${MARCH_DEPARTURE}"]`).click();
    await page.getByRole('radio', { name: /Superior/ }).check();
    await page.getByRole('combobox', { name: 'Питание' }).click();
    await page.getByRole('listbox').getByRole('option', { name: 'AI · Всё включено — 12 000 сом. за ночь', exact: true }).click();
    await page.getByRole('button', { name: 'Больше: Дети' }).click();
    await page.getByLabel(/Трансфер/).check();
    await page.getByLabel(/Медицинская страховка/).check();

    await expect(page.getByTestId('calc-total')).toHaveText('1 510 227 сом.');
    await expect(page.getByTestId('calc-prepayment')).toHaveText('453 068 сом.');
    const breakdown = page.locator('aside dl');
    await expect(breakdown).toContainText('350 000 × 1,2 × 1,15 × 2,7');
    await expect(breakdown).toContainText('1 304 100 сом.');
    await expect(breakdown).toContainText('226 800 сом.');
    await expect(breakdown).toContainText('45 000 сом.');
    await expect(breakdown).toContainText('48 000 сом.');
    await expect(breakdown).toContainText('1 623 900 сом.');
    await expect(breakdown).toContainText('−113 673 сом.');

    // Параметры живут в адресе: после входа клиент вернётся к той же брони (ФФ-1.4).
    await expect(page).toHaveURL(new RegExp(`departure=${MARCH_DEPARTURE}`));
    const login = page.getByRole('link', { name: 'Войти и забронировать' });
    await expect(login).toHaveAttribute('href', new RegExp(`^/login\\?returnTo=%2Fbook%2Ftour%2F${MARCH_DEPARTURE}`));

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, `f2-tour-${info.project.name.replace('chrome-', '')}.png`), fullPage: true });
  });

  test('несуществующий тур — понятная страница со ссылкой в каталог', async ({ page }) => {
    await page.goto('/tours/00000000-0000-0000-0000-000000000099');
    await expect(page.getByRole('heading', { name: 'Тур не найден' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'В каталог туров' })).toBeVisible();
  });
});

test('Направление Э-1.5 — туры и отели', async ({ page }, info) => {
  await page.goto(`/tours/${ANTALYA}`);
  await page.getByRole('link', { name: /Всё о направлении Анталья/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Анталья');
  await expect(page.getByRole('heading', { name: 'Отели' })).toBeVisible();
  await expect(page.locator('#dest-tours ~ * article, section[aria-labelledby="dest-tours"] article').first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: path.join(SHOTS, `f2-destination-${info.project.name.replace('chrome-', '')}.png`), fullPage: true });
});

test('Длинная программа тура показывает один день и позволяет выбрать последний', async ({ page }) => {
  await page.route('**/api/v1/tours/' + ANTALYA, async route => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.description = Array.from({ length: 12 }, (_, i) => 'День ' + (i + 1) + '. Остановка ' + (i + 1)).join('\n');
    await route.fulfill({ response, json: body });
  });
  await page.goto('/tours/' + ANTALYA);
  const program = page.getByRole('group', { name: 'Программа по дням' });
  await expect(program.getByRole('button', { name: /^День / })).toHaveCount(5);
  await program.getByRole('combobox').click();
  await page.getByRole('option', { name: 'День 12', exact: true }).click();
  await expect(page.getByText('День 12. Остановка 12')).toBeVisible();
  await expect(page.getByText('День 1. Остановка 1', { exact: true })).toHaveCount(0);
});
