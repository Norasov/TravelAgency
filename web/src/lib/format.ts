import type { Language } from './prefs';

/** Целое число с разделителем тысяч по языку: «1 215» для ru и tg, «1,215» для en. */
export function formatNumber(value: number, lang: Language): string {
  // ru-RU ставит неразрывный пробел между тысячами: «1 215» не переносится на две строки.
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: 0 }).format(Math.round(value));
}

/** Число с дробной частью (курс, комиссия, коэффициент): «12,5» для ru и tg, «12.5» для en; лишние нули не пишутся. */
export function formatDecimal(value: number, lang: Language, digits = 2): string {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: digits }).format(value);
}

/** Короткая сумма в сомони для таблиц (ТЗ 6.1): «1 215 сом.» для ru и tg, «TJS 1,215» для en. */
export function formatSomoni(value: number, lang: Language): string {
  const n = formatNumber(value, lang);
  return lang === 'en' ? `TJS ${n}` : `${n}\u00a0сом.`;
}

// Таджикских названий месяцев и дней в Intl браузеров нет, поэтому они здесь.
const TG_MONTHS = ['январи', 'феврали', 'марти', 'апрели', 'майи', 'июни', 'июли', 'августи', 'сентябри', 'октябри', 'ноябри', 'декабри'];
const TG_MONTH_TITLES = ['Январ', 'Феврал', 'Март', 'Апрел', 'Май', 'Июн', 'Июл', 'Август', 'Сентябр', 'Октябр', 'Ноябр', 'Декабр'];
const TG_MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const TG_WEEKDAYS = ['Якшанбе', 'Душанбе', 'Сешанбе', 'Чоршанбе', 'Панҷшанбе', 'Ҷумъа', 'Шанбе'];
const TG_WEEKDAYS_SHORT = ['Яш', 'Дш', 'Сш', 'Чш', 'Пш', 'Ҷм', 'Шб'];

const locale = (lang: Language) => (lang === 'en' ? 'en-US' : 'ru-RU');
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const part = (parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes) =>
  parts.find((p) => p.type === type)?.value.replace('.', '') ?? '';

/** Дата для людей (ТЗ 6.1): «17 дек 2026», «17 декабри 2026», «Dec 17, 2026». */
export function formatDay(date: Date, lang: Language, withYear = true): string {
  if (lang === 'tg') return `${date.getDate()} ${TG_MONTHS[date.getMonth()]}${withYear ? ` ${date.getFullYear()}` : ''}`;
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) };
  if (lang === 'en') return new Intl.DateTimeFormat('en-US', opts).format(date);
  const parts = new Intl.DateTimeFormat('ru-RU', opts).formatToParts(date);
  return [part(parts, 'day'), part(parts, 'month'), withYear ? part(parts, 'year') : ''].filter(Boolean).join(' ');
}

/** Короткая дата без года для строки поиска: «26 дек», «Dec 26». */
export function formatShortDay(date: Date, lang: Language): string {
  if (lang === 'tg') return `${date.getDate()} ${TG_MONTHS_SHORT[date.getMonth()]}`;
  return formatDay(date, lang, false);
}

/** Заголовок месяца в календаре: «Декабрь 2026». */
export function formatMonthTitle(date: Date, lang: Language): string {
  if (lang === 'tg') return `${TG_MONTH_TITLES[date.getMonth()]} ${date.getFullYear()}`;
  const parts = new Intl.DateTimeFormat(locale(lang), { month: 'long', year: 'numeric' }).formatToParts(date);
  return `${capitalize(part(parts, 'month'))} ${part(parts, 'year')}`;
}

export function weekdayName(date: Date, lang: Language): string {
  if (lang === 'tg') return TG_WEEKDAYS[date.getDay()];
  return capitalize(new Intl.DateTimeFormat(locale(lang), { weekday: 'long' }).format(date));
}

/** Короткие дни недели с понедельника. */
export function weekdayShortNames(lang: Language): string[] {
  if (lang === 'tg') return [...TG_WEEKDAYS_SHORT.slice(1), TG_WEEKDAYS_SHORT[0]];
  const fmt = new Intl.DateTimeFormat(locale(lang), { weekday: 'short' });
  return Array.from({ length: 7 }, (_, i) => capitalize(fmt.format(new Date(2024, 0, 1 + i)))); // 1 янв 2024 — понедельник
}

/** DateOnly из API («2026-12-26») — локальная дата без сдвига по часовому поясу. */
export function parseDateOnly(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toDateOnly(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}
