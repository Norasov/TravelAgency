import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { useMe } from '@/api/auth';
import { useToken } from '@/lib/token';
import { lazy, Suspense } from 'react';
const AccountMenu = lazy(() => import('./AccountMenu').then((m) => ({ default: m.AccountMenu })));
import { LanguageMenu } from './PrefsMenus';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <>
      <svg width={size * 1.6} height={size} viewBox="0 0 48 30" fill="#24d7dd" aria-hidden>
        <path d="M0 28 14 2l10 17L32 7l15 21Z" />
      </svg>
      <span className="whitespace-nowrap font-headline text-title-lg tracking-tight text-on-lapis ">TravelAgency</span>
    </>
  );
}

const NAV = [
  { to: '/tours', key: 'nav.tours' },
  { to: '/weekend', key: 'nav.weekend' },
  { to: '/stays', key: 'nav.stays' },
  { to: '/partners/join', key: 'nav.becomePartner' },
] as const;

/**
 * Липкая шапка 80 px (ТЗ 3.1, 11.3): логотип, меню из 4 пунктов, кнопка языка, «Войти» (у вошедшего — меню кабинета).
 * До 1280 px промежутки меньше, а язык показан кодом (RU), чтобы на 1024 px всё стояло в одну строку.
 */
export function Header({ children }: { children?: React.ReactNode }) {
  const { t } = useTranslation();
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  return (
    <header className="lake-header sticky top-0 z-30 border-b border-white/15 bg-lapis text-on-lapis">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-field focus:bg-sky-accent focus:px-4 focus:py-2 focus:text-on-sky-accent"
      >
        {t('nav.skipToContent')}
      </a>
      <div className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between gap-3 px-6 xl:gap-6 xl:px-12">
        <div className="flex min-w-0 items-center gap-4 xl:gap-10">
          <Link to="/" className="flex min-h-[44px] items-center gap-2.5 rounded-field">
            <Logo />
          </Link>
          {children ?? (<nav aria-label={t('nav.main')} className="flex items-center xl:gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[44px] items-center whitespace-nowrap rounded-field px-2 font-label text-label-md xl:px-3.5 xl:text-label-lg',
                    'transition-colors duration-state-change ease-state-change hover:bg-white/10',
                    isActive && 'bg-white/10',
                  )
                }
              >
                {t(item.key)}
              </NavLink>
            ))}
          </nav>)}
        </div>
        <div className="flex shrink-0 items-center gap-2 xl:gap-3">
          {me.data?.id && (
            <Link
              className="grid size-10 place-items-center rounded-full hover:bg-white/10"
              aria-label={t('lake.saved')}
              title={t('lake.saved')}
              to="/favorites"
            >
              <Heart size={20} />
            </Link>
          )}
          <LanguageMenu />
          <Link className="home-shortcut" to="/">
            {t('pages.toHome')}
          </Link>
          {signedIn ? (
            <Suspense fallback={<div className="h-10 w-28" aria-busy />}>
              <AccountMenu />
            </Suspense>
          ) : (
            <ButtonLink to="/login" className="whitespace-nowrap px-4 xl:px-5">
              {t('nav.login')}
            </ButtonLink>
          )}
        </div>
      </div>
    </header>
  );
}
