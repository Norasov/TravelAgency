import type { ReactNode } from 'react';
import {
  BadgeDollarSign,
  BedDouble,
  BusFront,
  ChartColumn,
  CalendarCheck,
  Home,
  LayoutDashboard,
  Map,
  ShieldCheck,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { homeFor, useMe, type Role } from '@/api/auth';
import { ButtonLink } from '@/components/ui/Button';
import { ErrorState } from '@/components/ErrorState';
import { useToken } from '@/lib/token';
import { Header } from '@/components/layout/Header';
import { cn } from '@/lib/cn';
import { Toaster } from '@/components/Toast';

interface MenuItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  /** Пункт только для этих ролей (администрирование — только Admin). */
  roles?: Role[];
}

/**
 * Кабинет открывается только после входа и только своей роли (ФТ-1.8): без входа — страница входа
 * с возвратом сюда же, с чужой ролью — «Нет доступа» и ссылка в свой кабинет.
 * Роли приходят из GET /auth/me; сервер всё равно проверяет их по токену в каждом запросе.
 */
function Guard({ roles }: { roles: Role[] }) {
  const { t } = useTranslation();
  const location = useLocation();
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  if (!signedIn) {
    return <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  if (me.isError) return <ErrorState error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  if (!me.data.roles.some((r) => roles.includes(r))) {
    return (
      <div className="flex max-w-2xl flex-col items-start gap-4 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-8">
        <h1 className="font-headline text-headline-md uppercase">{t('errors.forbidden')}</h1>
        <p className="font-body text-body-lg text-dark-on-surface-variant">{t('pages.forbiddenText')}</p>
        <ButtonLink to={homeFor(me.data)}>{t('nav.account')}</ButtonLink>
      </div>
    );
  }
  return <Outlet />;
}

/**
 * Кабинеты на тёмных поверхностях dark-* (ТЗ 11.4): шапка сайта сверху, левое меню 240 px с иконками и подписями.
 */
function CabinetShell({ title, items, roles, toasts }: { title: string; items: MenuItem[]; roles: Role[]; toasts?: boolean }) {
  const me = useMe();
  const visible = items.filter((item) => !item.roles || item.roles.some((r) => me.data?.roles.includes(r)));
  return (
    <div className="flex min-h-screen flex-col bg-dark-background text-dark-on-background">
      <Header />
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-6 py-8 xl:gap-8 xl:px-12">
        <nav aria-label={title} className="w-56 shrink-0 xl:w-60">
          <p className="mb-3 px-3 font-label text-label-sm uppercase tracking-wider text-dark-on-surface-variant">{title}</p>
          <ul className="flex flex-col gap-1">
            {visible.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-[44px] items-center gap-3 rounded-field px-3 font-label text-label-lg',
                      'transition-colors duration-state-change ease-state-change [&_svg]:size-5',
                      isActive
                        ? 'bg-dark-surface-container-high text-dark-on-surface [&_svg]:text-sky-accent'
                        : 'text-dark-on-surface-variant hover:bg-dark-surface-container-low hover:text-dark-on-surface',
                    )
                  }
                >
                  {item.icon}
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" className="min-w-0 flex-1" tabIndex={-1}>
          <Guard roles={roles} />
        </main>
      </div>
      {/* Всплывающие подтверждения — только в панели сотрудника; в кабинете клиента сообщения стоят рядом с формой. */}
      {toasts ? <Toaster /> : null}
      <ScrollRestoration />
    </div>
  );
}

export function AccountLayout() {
  const { t } = useTranslation();
  return (
    <CabinetShell
      roles={['Client']}
      title={t('layout.account')}
      items={[
        { to: '/account/bookings', label: t('layout.bookings'), icon: <CalendarCheck strokeWidth={1.75} /> },
        { to: '/account/profile', label: t('layout.profile'), icon: <UserRound strokeWidth={1.75} /> },
      ]}
    />
  );
}

export function StaffLayout() {
  const { t } = useTranslation();
  return (
    <CabinetShell
      roles={['Admin', 'Manager']}
      toasts
      title={t('layout.staff')}
      items={[
        { to: '/staff', label: t('layout.desk'), icon: <LayoutDashboard strokeWidth={1.75} />, end: true },
        { to: '/staff/bookings', label: t('layout.staffBookings'), icon: <CalendarCheck strokeWidth={1.75} /> },
        { to: '/staff/stay-bookings', label: t('layout.stayBookings'), icon: <BedDouble strokeWidth={1.75} /> },
        { to: '/staff/clients', label: t('layout.clients'), icon: <Users strokeWidth={1.75} /> },
        { to: '/staff/debtors', label: t('layout.debtors'), icon: <Wallet strokeWidth={1.75} /> },
        { to: '/staff/tours', label: t('layout.tours'), icon: <Map strokeWidth={1.75} /> },
        { to: '/staff/departures', label: t('layout.departures'), icon: <BusFront strokeWidth={1.75} /> },
        { to: '/staff/stay-occupancy', label: t('layout.stayOccupancy'), icon: <ChartColumn strokeWidth={1.75} /> },
        { to: '/admin/users', label: t('layout.admin'), icon: <ShieldCheck strokeWidth={1.75} />, roles: ['Admin'] },
      ]}
    />
  );
}

export function PartnerLayout() {
  const { t } = useTranslation();
  return (
    <CabinetShell
      roles={['Partner']}
      toasts
      title={t('layout.partner')}
      items={[
        { to: '/partner', label: t('layout.partnerHome'), icon: <Home strokeWidth={1.75} />, end: true },
        { to: '/partner/tours', label: t('layout.tours'), icon: <Map strokeWidth={1.75} /> },
        { to: '/partner/stays', label: t('layout.partnerStays'), icon: <BedDouble strokeWidth={1.75} /> },
        { to: '/partner/bookings', label: t('layout.staffBookings'), icon: <CalendarCheck strokeWidth={1.75} /> },
        { to: '/partner/payouts', label: t('layout.payouts'), icon: <BadgeDollarSign strokeWidth={1.75} /> },
        { to: '/partner/profile', label: t('layout.profile'), icon: <UserRound strokeWidth={1.75} /> },
      ]}
    />
  );
}
