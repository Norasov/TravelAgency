import { Mountain } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePrefs, type Language } from '@/lib/prefs';
import { usePublicSettings } from '@/api/settings';

const linkClass = 'flex min-h-[44px] items-center rounded-sm transition-colors duration-state-change hover:text-sky-accent';

/** Подвал по эталону: логотип, адрес, условия отмены, контакты и быстрый выбор двух других языков. */
export function Footer() {
  const { t } = useTranslation();
  const { language, setLanguage } = usePrefs();
  const { data: contact } = usePublicSettings();
  const otherLanguages = (['tg', 'ru', 'en'] as Language[]).filter((l) => l !== language);
  return (
    <footer className="border-t border-white/15 bg-lapis py-10 text-on-lapis">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-6 px-6 xl:px-12">
        <div className="flex items-center gap-4">
          <Mountain className="size-6 text-sky-accent" strokeWidth={2} aria-hidden />
          <div className="flex flex-col">
            <span className="font-title text-title-md text-on-lapis">{t('brand.country')}</span>
            {contact?.address ? <span className="font-body text-body-sm text-ice-blue">{contact.address}</span> : null}
          </div>
        </div>
        <div className="flex items-center gap-6">
          <Link to="/terms" className={linkClass}>
            <span className="font-body text-body-md">{t('footer.cancellation')}</span>
          </Link>
          <Link to="/about" className={linkClass}>
            <span className="font-body text-body-md">{t('footer.contacts')}</span>
          </Link>
          {otherLanguages.map((lang) => (
            <button key={lang} type="button" lang={lang} className={linkClass} onClick={() => setLanguage(lang)}>
              <span className="font-label text-label-md">{t(`language.${lang}`)}</span>
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}
