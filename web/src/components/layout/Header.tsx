import { Mountain } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { CurrencyMenu, LanguageMenu } from './PrefsMenus';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <>
      <Mountain className="shrink-0 text-sky-accent" style={{ width: size, height: size }} strokeWidth={2} aria-hidden />
      <span className="font-headline text-headline-sm tracking-tight text-on-lapis">TravelAgency</span>
    </>
  );
}

const NAV = [
  { to: '/tours', key: 'nav.tours' },
  { to: '/weekend', key: 'nav.weekend' },
  { to: '/stays', key: 'nav.stays' },
  { to: '/partners/join', key: 'nav.becomePartner' },
] as const;

/** Липкая шапка 80 px (ТЗ 3.1, 11.3): логотип, меню из 4 пунктов, кнопки языка и валюты, «Войти». */
export function Header() {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-30 border-b border-white/15 bg-lapis text-on-lapis">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-field focus:bg-sky-accent focus:px-4 focus:py-2 focus:text-on-sky-accent"
      >
        {t('nav.skipToContent')}
      </a>
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-page-margin">
        <div className="flex items-center gap-10">
          <Link to="/" className="flex min-h-[44px] items-center gap-2.5 rounded-field">
            <Logo />
          </Link>
          <nav aria-label={t('nav.main')} className="flex items-center gap-1">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[44px] items-center rounded-field px-3.5 font-label text-label-lg',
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
        <div className="flex items-center gap-3">
          <LanguageMenu />
          <CurrencyMenu />
          <ButtonLink to="/login">{t('nav.login')}</ButtonLink>
        </div>
      </div>
    </header>
  );
}
