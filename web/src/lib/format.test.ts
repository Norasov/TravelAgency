import { describe, expect, it } from 'vitest';
import { formatDay, formatSomoni } from './format';
import { normalizeStoredPrefs } from './prefs';

describe('деньги и даты (ТЗ 6.1)', () => {
  it('сумма в сомони по языку', () => {
    expect(formatSomoni(1215, 'ru')).toBe('1 215 сом.');
    expect(formatSomoni(1215, 'tg')).toBe('1 215 сом.');
    expect(formatSomoni(1215, 'en')).toBe('TJS 1,215');
  });

  it('дата по языку', () => {
    const d = new Date(2026, 11, 17);
    expect(formatDay(d, 'ru')).toBe('17 дек 2026');
    expect(formatDay(d, 'tg')).toBe('17 декабри 2026');
    expect(formatDay(d, 'en')).toBe('Dec 17, 2026');
  });
});

describe('перенос старых настроек', () => {
  it.each(['EUR', 'RUB', 'TJS', 'USD'])('сохраняет язык без настройки %s', (currency) => {
    expect(normalizeStoredPrefs({ language: 'tg', currency, currencyManual: true })).toEqual({ language: 'tg' });
  });
});
