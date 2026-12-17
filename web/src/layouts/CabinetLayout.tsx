import type { ReactNode } from 'react';
import {
  BadgeDollarSign,
  BedDouble,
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
import { NavLink, Outlet, ScrollRestoration } from 'react-router';
import { Header } from '@/components/layout/Header';
import { cn } from '@/lib/cn';

interface MenuItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

/**
 * Кабинеты на тёмных поверхностях dark-* (ТЗ 11.4): шапка сайта сверху, левое меню 240 px с иконками и подписями.
 */
function CabinetShell({ title, items }: { title: string; items: MenuItem[] }) {
  return (
    <div className="flex min-h-screen flex-col bg-dark-background text-dark-on-background">
      <Header />
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-6 py-8 xl:gap-8 xl:px-12">
        <nav aria-label={title} className="w-56 shrink-0 xl:w-60">
          <p className="mb-3 px-3 font-label text-label-sm uppercase tracking-wider text-dark-on-surface-variant">{title}</p>
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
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
          <Outlet />
        </main>
      </div>
      <ScrollRestoration />
    </div>
  );
}

export function AccountLayout() {
  const { t } = useTranslation();
  return (
    <CabinetShell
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
      title={t('layout.staff')}
      items={[
        { to: '/staff', label: t('layout.desk'), icon: <LayoutDashboard strokeWidth={1.75} />, end: true },
        { to: '/staff/clients', label: t('layout.clients'), icon: <Users strokeWidth={1.75} /> },
        { to: '/staff/tours', label: t('layout.tours'), icon: <Map strokeWidth={1.75} /> },
        { to: '/staff/bookings', label: t('layout.staffBookings'), icon: <CalendarCheck strokeWidth={1.75} /> },
        { to: '/staff/debtors', label: t('layout.debtors'), icon: <Wallet strokeWidth={1.75} /> },
        { to: '/admin/users', label: t('layout.admin'), icon: <ShieldCheck strokeWidth={1.75} /> },
      ]}
    />
  );
}

export function PartnerLayout() {
  const { t } = useTranslation();
  return (
    <CabinetShell
      title={t('layout.partner')}
      items={[
        { to: '/partner', label: t('layout.partnerHome'), icon: <Home strokeWidth={1.75} />, end: true },
        { to: '/partner/tours', label: t('layout.tours'), icon: <Map strokeWidth={1.75} /> },
        { to: '/partner/stays', label: t('layout.partnerStays'), icon: <BedDouble strokeWidth={1.75} /> },
        { to: '/partner/bookings', label: t('layout.staffBookings'), icon: <CalendarCheck strokeWidth={1.75} /> },
        { to: '/partner/payouts', label: t('layout.payouts'), icon: <BadgeDollarSign strokeWidth={1.75} /> },
      ]}
    />
  );
}
