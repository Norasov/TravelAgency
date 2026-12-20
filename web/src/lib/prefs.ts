import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const LANGUAGES = ['tg', 'ru', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Первый визит: язык браузера (tg, ru или en), любой другой — русский (ТЗ 6.1). */
export function detectLanguage(): Language {
  const candidates = typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  for (const tag of candidates) {
    const code = tag?.slice(0, 2).toLowerCase();
    if ((LANGUAGES as readonly string[]).includes(code)) return code as Language;
  }
  return 'ru';
}

const initialLanguage = detectLanguage();

interface PrefsState {
  language: Language;
  setLanguage: (language: Language) => void;
}

// В старых версиях хранилась и валюта. При обновлении переносим только язык.
export function normalizeStoredPrefs(stored: unknown) {
  const previous = stored && typeof stored === 'object' && 'language' in stored ? stored.language : undefined;
  return { language: LANGUAGES.find((lang) => lang === previous) ?? initialLanguage };
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({ language: initialLanguage, setLanguage: (language) => set({ language }) }),
    { name: 'ta.prefs', version: 3, migrate: (stored) => normalizeStoredPrefs(stored) },
  ),
);
