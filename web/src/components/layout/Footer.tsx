import { Logo } from './Header';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { usePublicSettings } from '@/api/settings';

const linkClass = 'flex min-h-[44px] items-center rounded-sm transition-colors duration-state-change hover:text-sky-accent';

/** Подвал: логотип, адрес, условия отмены и контакты. Язык выбирается в шапке. */
export function Footer() {
  const { t } = useTranslation();
  const { data: contact } = usePublicSettings();
  const wa = contact?.whatsApp?.replace(/\D/g, '');
  const tg = contact?.telegram?.replace(/^@/, '');
  const here = useLocation().pathname === '/about';
  return (
    <footer className="site-foot">
      <div>
        <Link to="/" className="flex items-center gap-2">
          <Logo size={18} />
        </Link>
        <nav aria-label={t('customRoute.about')}>
          <Link className={linkClass} to="/about">
            {t('customRoute.about')}
          </Link>
          <Link className={linkClass} to="/about#about-contacts">
            {t('footer.contacts')}
          </Link>
          <Link className={linkClass} to="/terms">
            {t('footer.cancellation')}
          </Link>
        </nav>
        <div>
          {!here && tg && /^[A-Za-z0-9_]{5,32}$/.test(tg) && (
            <a href={'https://t.me/' + tg} target="_blank" rel="noreferrer">
              Telegram
            </a>
          )}
          {!here && wa && (
            <a href={'https://wa.me/' + wa} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          )}
          <a href="/lake/credits.txt" target="_blank" rel="noreferrer">
            {t('lake.photos')}
          </a>
        </div>
      </div>
    </footer>
  );
}
