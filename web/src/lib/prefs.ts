import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const LANGUAGES = ['tg', 'ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

export const CURRENCIES = ['TJS', 'USD', 'EUR'] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Валюта по умолчанию для языка (ТЗ 6.1, Б-13): tg и ru — сомони, en — доллары. */
export const currencyForLanguage = (lang: Language): Currency => (lang === 'en' ? 'USD' : 'TJS');

/** Первый визит: язык браузера (tg, ru или en), любой другой — русский (ТЗ 6.1). */
export function detectLanguage(): Language {
  const candidates = typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  for (const tag of candidates) {
    const code = tag?.slice(0, 2).toLowerCase();
    if ((LANGUAGES as readonly string[]).includes(code)) return code as Language;
  }
  return 'ru';
}

interface PrefsState {
  language: Language;
  currency: Currency;
  /** Валюта выбрана вручную — больше не следует за языком. */
  currencyManual: boolean;
  setLanguage: (lang: Language) => void;
  setCurrency: (currency: Currency) => void;
}

const initialLanguage = detectLanguage();

/** Устаревшая валюта после обновления заменяется доступной по языку; язык не теряется. */
export function normalizeStoredPrefs(stored: unknown) {
  const previous = stored && typeof stored === 'object' ? stored as Record<string, unknown> : {};
  const language = LANGUAGES.find((value) => value === previous.language) ?? initialLanguage;
  const selected = CURRENCIES.find((value) => value === previous.currency);
  const currency = selected ?? currencyForLanguage(language);
  const currencyManual = Boolean(selected) && previous.currencyManual === true;
  return { language, currency, currencyManual };
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      language: initialLanguage,
      currency: currencyForLanguage(initialLanguage),
      currencyManual: false,
      setLanguage: (language) =>
        set((s) => ({ language, currency: s.currencyManual ? s.currency : currencyForLanguage(language) })),
      setCurrency: (currency) => set({ currency, currencyManual: true }),
    }),
    {
      name: 'ta.prefs',
      version: 2,
      migrate: (stored) => ({ ...(stored as object), ...normalizeStoredPrefs(stored) }) as PrefsState,
    },
  ),
);
