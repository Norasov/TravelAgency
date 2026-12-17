import { Mountain } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { useToken } from '@/lib/token';
import { AccountMenu } from './AccountMenu';
import { CurrencyMenu, LanguageMenu } from './PrefsMenus';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <>
      <Mountain className="shrink-0 text-sky-accent" style={{ width: size, height: size }} strokeWidth={2} aria-hidden />
      <span className="whitespace-nowrap font-headline text-title-lg tracking-tight text-on-lapis xl:text-headline-sm">TravelAgency</span>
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
 * Липкая шапка 80 px (ТЗ 3.1, 11.3): логотип, меню из 4 пунктов, кнопки языка и валюты, «Войти» (у вошедшего — меню кабинета).
 * До 1280 px промежутки меньше, а язык показан кодом (RU), чтобы на 1024 px всё стояло в одну строку.
 */
export function Header() {
  const { t } = useTranslation();
  const signedIn = useToken((s) => Boolean(s.token));
  return (
    <header className="sticky top-0 z-30 border-b border-white/15 bg-lapis text-on-lapis">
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
          <nav aria-label={t('nav.main')} className="flex items-center xl:gap-1">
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
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 xl:gap-3">
          <LanguageMenu />
          <CurrencyMenu />
          {signedIn ? (
            <AccountMenu />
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
