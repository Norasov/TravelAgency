import { Mountain } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePublicSettings } from '@/api/settings';

const linkClass = 'flex min-h-[44px] items-center rounded-sm transition-colors duration-state-change hover:text-sky-accent';

/** Подвал: логотип, адрес, условия отмены и контакты. Язык выбирается в шапке. */
export function Footer() {
  const { t } = useTranslation();
  const { data: contact } = usePublicSettings();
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
          <a className={linkClass} href="/lake/credits.txt" target="_blank" rel="noreferrer">{t('lake.photos')}</a>
          <Link to="/terms" className={linkClass}>
            <span className="font-body text-body-md">{t('footer.cancellation')}</span>
          </Link>
          <Link to="/about" className={linkClass}>
            <span className="font-body text-body-md">{t('footer.contacts')}</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
