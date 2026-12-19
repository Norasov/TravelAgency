import { describe, expect, it } from 'vitest';
import { formatDay, formatSomoni } from './format';
import { normalizeStoredPrefs, usePrefs } from './prefs';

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

describe('язык и валюта — независимые настройки', () => {
  it('валюта следует за языком, пока её не выбрали вручную', () => {
    usePrefs.setState({ language: 'ru', currency: 'TJS', currencyManual: false });
    usePrefs.getState().setLanguage('en');
    expect(usePrefs.getState().currency).toBe('USD');
    usePrefs.getState().setLanguage('tg');
    expect(usePrefs.getState().currency).toBe('TJS');

    usePrefs.getState().setCurrency('EUR');
    usePrefs.getState().setLanguage('en');
    expect(usePrefs.getState().currency).toBe('EUR');
  });

  it('старую сохранённую настройку RUB убирает без потери языка', () => {
    expect(normalizeStoredPrefs({ language: 'ru', currency: 'RUB', currencyManual: true }))
      .toEqual({ language: 'ru', currency: 'TJS', currencyManual: false });
    expect(normalizeStoredPrefs({ language: 'en', currency: 'RUB', currencyManual: true }))
      .toEqual({ language: 'en', currency: 'USD', currencyManual: false });
  });
});
