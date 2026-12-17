import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ru from './ru.json';
import { usePrefs, type Language } from '@/lib/prefs';

// Русский — запасной язык и всегда в сборке; таджикский и английский грузятся, только когда нужны.
const loaders: Record<Exclude<Language, 'ru'>, () => Promise<{ default: Record<string, unknown> }>> = {
  tg: () => import('./tg.json'),
  en: () => import('./en.json'),
};

async function ensureLanguage(lang: Language) {
  if (lang !== 'ru' && !i18n.hasResourceBundle(lang, 'translation')) {
    const { default: bundle } = await loaders[lang]();
    i18n.addResourceBundle(lang, 'translation', bundle);
  }
}

async function switchLanguage(lang: Language) {
  await ensureLanguage(lang);
  await i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
  document.title = i18n.t('meta.title');
}

/** Готовит переводы до первого показа, чтобы не мигал русский текст. */
export async function initI18n() {
  await i18n.use(initReactI18next).init({
    resources: { ru: { translation: ru } },
    lng: 'ru',
    fallbackLng: 'ru',
    interpolation: { escapeValue: false },
  });
  await switchLanguage(usePrefs.getState().language);

  // Язык живёт в настройках: при смене меняются интерфейс, <html lang> и Accept-Language запросов.
  usePrefs.subscribe((state, prev) => {
    if (state.language !== prev.language) void switchLanguage(state.language);
  });
}

export default i18n;
