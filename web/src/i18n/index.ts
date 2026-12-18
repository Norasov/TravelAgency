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

/**
 * Тексты отдельных разделов (каталог, карточка тура, калькулятор) грузятся вместе с их страницами,
 * чтобы не утяжелять первую загрузку главной (ТЗ 8.2).
 */
const sections = {
  tours: { ru: () => import('./sections/tours.ru.json'), tg: () => import('./sections/tours.tg.json'), en: () => import('./sections/tours.en.json') },
  cabinet: { ru: () => import('./sections/cabinet.ru.json'), tg: () => import('./sections/cabinet.tg.json'), en: () => import('./sections/cabinet.en.json') },
  auth: { ru: () => import('./sections/auth.ru.json'), tg: () => import('./sections/auth.tg.json'), en: () => import('./sections/auth.en.json') },
  stays: { ru: () => import('./sections/stays.ru.json'), tg: () => import('./sections/stays.tg.json'), en: () => import('./sections/stays.en.json') },
  admin: { ru: () => import('./sections/admin.ru.json'), tg: () => import('./sections/admin.tg.json'), en: () => import('./sections/admin.en.json') },
  partner: { ru: () => import('./sections/partner.ru.json'), tg: () => import('./sections/partner.tg.json'), en: () => import('./sections/partner.en.json') },
  staff: { ru: () => import('./sections/staff.ru.json'), tg: () => import('./sections/staff.tg.json'), en: () => import('./sections/staff.en.json') },
  booking: { ru: () => import('./sections/booking.ru.json'), tg: () => import('./sections/booking.tg.json'), en: () => import('./sections/booking.en.json') },
} satisfies Record<string, Record<Language, () => Promise<{ default: Record<string, unknown> }>>>;
type Section = keyof typeof sections;
const loadedSections = new Set<Section>();

async function addSection(name: Section, lang: Language) {
  const { default: bundle } = await sections[name][lang]();
  i18n.addResourceBundle(lang, 'translation', bundle, true, false);
}

/** Подгружает тексты раздела на текущем языке и на русском (запасной язык). */
export async function loadSection(name: Section) {
  const lang = usePrefs.getState().language;
  await ensureLanguage(lang);
  await Promise.all([...new Set<Language>(['ru', lang])].map((l) => addSection(name, l)));
  loadedSections.add(name);
}

async function switchLanguage(lang: Language) {
  await ensureLanguage(lang);
  await Promise.all([...loadedSections].map((name) => addSection(name, lang)));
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
