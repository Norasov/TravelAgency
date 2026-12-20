import { expect, test } from '@playwright/test';

/**
 * Контраст текста не меньше 4.5:1 (ТЗ 6.5, WCAG AA). Для каждого видимого текста берётся его цвет и фон —
 * с наложением полупрозрачных слоёв (white/10 поверх полосы). У градиентной полосы проверяются оба края.
 */
test('контраст текста на главной ≥ 4.5:1', async ({ page }, info) => {
  test.skip(info.project.name !== 'chrome-1440', 'Достаточно одного размера');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#guesthouses article')).toHaveCount(3);
  // Форма «Свой маршрут» грузится, когда до неё долистали.
  await page.getByRole('heading', { name: 'Ваше путешествие — по вашим правилам' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Подобрать маршрут' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  const report = await page.evaluate(() => {
    type RGBA = [number, number, number, number];
    const parse = (c: string): RGBA => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) {
        const ok = c.match(/oklab|oklch|color\(/);
        if (ok) {
          const cv = document.createElement('canvas').getContext('2d')!;
          cv.fillStyle = c;
          cv.fillRect(0, 0, 1, 1);
          const d = cv.getImageData(0, 0, 1, 1).data;
          return [d[0], d[1], d[2], d[3] / 255];
        }
        return [0, 0, 0, 0];
      }
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p[3] ?? 1];
    };
    const toRgb = (c: string): RGBA => {
      const cv = document.createElement('canvas').getContext('2d')!;
      cv.clearRect(0, 0, 1, 1);
      cv.fillStyle = c;
      cv.fillRect(0, 0, 1, 1);
      const d = cv.getImageData(0, 0, 1, 1).data;
      return [d[0], d[1], d[2], d[3] / 255];
    };
    const over = (top: RGBA, bottom: RGBA): RGBA => {
      const a = top[3] + bottom[3] * (1 - top[3]);
      return [0, 1, 2].map((i) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / (a || 1)).concat(a) as RGBA;
    };
    const lum = ([r, g, b]: RGBA) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a: RGBA, b: RGBA) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };

    // Фоны от элемента вверх: для градиента — варианты по его краевым цветам.
    // Цвет горизонтального градиента в точке x (стопы распределены равномерно).
    const at = (stops: RGBA[], f: number): RGBA => {
      const pos = Math.min(Math.max(f, 0), 1) * (stops.length - 1);
      const i = Math.min(Math.floor(pos), stops.length - 2);
      const k = pos - i;
      return [0, 1, 2, 3].map((c) => stops[i][c] + (stops[i + 1][c] - stops[i][c]) * k) as RGBA;
    };
    const backgrounds = (el: Element): RGBA[] => {
      const layers: Array<RGBA | RGBA[]> = [];
      const box = el.getBoundingClientRect();
      for (let n: Element | null = el; n; n = n.parentElement) {
        const cs = getComputedStyle(n);
        const grad = cs.backgroundImage.match(/(rgba?\([^)]+\)|oklab\([^)]+\)|oklch\([^)]+\)|#[0-9a-f]{3,8})/gi);
        if (cs.backgroundImage.includes('gradient') && grad) {
          const stops = grad.map((g) => toRgb(g));
          const g = n.getBoundingClientRect();
          // Худший случай — левый и правый край текста.
          layers.push([at(stops, (box.left - g.left) / g.width), at(stops, (box.right - g.left) / g.width)]);
        }
        const bg = toRgb(cs.backgroundColor);
        if (bg[3] > 0) layers.push(bg);
        if (bg[3] >= 1) break;
      }
      let variants: RGBA[] = [[255, 255, 255, 1]];
      for (const layer of layers.reverse()) {
        const opts = Array.isArray(layer[0]) ? (layer as RGBA[]) : [layer as RGBA];
        variants = variants.flatMap((v) => opts.map((o) => over(o, v)));
      }
      return variants;
    };

    const out: Array<{ text: string; ratio: number; color: string }> = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set<Element>();
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!el || seen.has(el) || !t.textContent?.trim()) continue;
      seen.add(el);
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width === 0 || cs.visibility === 'hidden' || el.closest('.sr-only,[aria-hidden="true"] svg')) continue;
      let color = toRgb(cs.color);
      const bgs = backgrounds(el);
      let opacity = 1;
      for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
      color = [color[0], color[1], color[2], color[3] * opacity];
      const worst = Math.min(...bgs.map((b) => ratio(over(color, b), b)));
      out.push({ text: t.textContent.trim().slice(0, 40), ratio: Math.round(worst * 100) / 100, color: cs.color });
    }
    // Подсказки в полях (placeholder) — white/60 на white/10 поверх полосы.
    for (const input of document.querySelectorAll<HTMLInputElement>('input[placeholder]')) {
      const ph = toRgb(getComputedStyle(input, '::placeholder').color);
      const worst = Math.min(...backgrounds(input).map((b) => ratio(over(ph, b), b)));
      out.push({ text: `placeholder: ${input.placeholder}`, ratio: Math.round(worst * 100) / 100, color: 'placeholder' });
    }
    void parse;
    return out.sort((a, b) => a.ratio - b.ratio);
  });

  console.log('Самые низкие пары:', JSON.stringify(report.slice(0, 8), null, 1));
  const failing = report.filter((r) => r.ratio < 4.5);
  expect(failing, JSON.stringify(failing, null, 1)).toEqual([]);
});
