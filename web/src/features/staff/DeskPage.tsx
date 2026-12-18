import { useEffect, type ReactNode } from 'react';
import { BusFront, CalendarPlus, Hourglass, Plus, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useDebtors, useOccupancy, useStaffBookings, useStaffStayBookings } from '@/api/staff';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { ButtonLink } from '@/components/ui/Button';
import { formatDay, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { PageHead, Panel } from './ui';

// shortcut: сроки брони как в appsettings (Booking:ExpirationHours 72, GuesthouseExpirationHours 24) — в списке броней нет ExpiresAt; убрать с Б-5.
const TOUR_HOLD_HOURS = 72;
const STAY_HOLD_HOURS = 24;
const sameDay = (iso: string, plusHours: number, today: string) => toDateOnly(new Date(new Date(iso).getTime() + plusHours * 3_600_000)) === today;

/**
 * Рабочий стол Э-3.1 (ФФ-3.1): четыре счётчика, нажатие открывает отфильтрованный список.
 * Пока нет Б-5 (GET /dashboard/staff), счётчики считаются из списков: новые брони, выезды на 7 дней, должники.
 */
export function DeskPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const fresh = useStaffBookings({ status: 'New', sortBy: 'createdAt', sortDesc: true, pageSize: 100 });
  const freshStays = useStaffStayBookings({ status: 'New', pageSize: 100 });
  const week = useOccupancy(7);
  const debtors = useDebtors();

  useEffect(() => {
    document.title = `${t('layout.desk')} — TravelAgency`;
  }, [t]);

  const failed = [fresh, freshStays, week, debtors].find((q) => q.isError);
  if (failed) return <ErrorState error={failed.error} onRetry={() => void Promise.all([fresh.refetch(), freshStays.refetch(), week.refetch(), debtors.refetch()])} />;

  const today = toDateOnly(new Date());
  const newToday = fresh.data?.data?.filter((b) => toDateOnly(new Date(b.createdAt!)) === today);
  const expiring = fresh.data?.data?.filter((b) => sameDay(b.createdAt!, TOUR_HOLD_HOURS, today));
  const expiringStays = freshStays.data?.data?.filter((b) => sameDay(b.createdAt!, STAY_HOLD_HOURS, today));
  const departures = week.data?.filter((d) => d.status !== 'Cancelled');
  const debt = debtors.data?.reduce((sum, d) => sum + (d.debt ?? 0), 0) ?? 0;
  const day = (v: string) => formatDay(parseDateOnly(v), language, false);

  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title={t('layout.desk')}
        lead={formatDay(new Date(), language)}
        actions={
          <ButtonLink to="/staff/bookings/new">
            <Plus className="size-5" strokeWidth={2} aria-hidden />
            {t('staff.newBooking')}
          </ButtonLink>
        }
      />
      <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Counter to="/staff/bookings?status=New" icon={<CalendarPlus />} label={t('staff.desk.newToday')} value={newToday?.length} />
        <Counter
          to="/staff/bookings?status=New&sort=createdAt"
          icon={<Hourglass />}
          label={t('staff.desk.expiring')}
          value={expiring && expiringStays ? expiring.length + expiringStays.length : undefined}
        />
        <Counter to="/staff/departures?days=7" icon={<BusFront />} label={t('staff.desk.departures')} value={departures?.length} />
        <Counter to="/staff/debtors" icon={<Wallet />} label={t('staff.desk.debtors')} value={debtors.data?.length} note={debtors.data ? money.short(debt) : undefined} />
      </ul>

      <div className="grid grid-cols-2 gap-6">
        <Panel title={t('staff.desk.expiringList')}>
          {expiring && expiringStays ? (
            expiring.length + expiringStays.length ? (
              <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
                {[
                  ...expiring.map((b) => ({ id: b.id!, href: `/staff/bookings/${b.id}`, number: b.number, who: b.clientName, what: b.tourTitle, total: b.totalAmount })),
                  ...expiringStays.map((b) => ({ id: b.id!, href: `/staff/stay-bookings/${b.id}`, number: b.number, who: b.clientName, what: b.guesthouseName, total: b.totalAmount })),
                ].map((b) => (
                  <li key={b.id}>
                    <Link to={b.href} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 hover:text-sky-accent">
                      <span className="min-w-0">
                        <span className="font-label text-label-lg">{b.number}</span> · {b.who}
                        <span className="block text-body-sm text-dark-on-surface-variant">{b.what}</span>
                      </span>
                      <span className="tabular-nums">{money.short(b.total ?? 0)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-body text-body-md text-dark-on-surface-variant">{t('staff.desk.noExpiring')}</p>
            )
          ) : (
            <div className="h-40 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
          )}
        </Panel>
        <Panel title={t('staff.desk.departuresList')}>
          {departures ? (
            departures.length ? (
              <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
                {departures.slice(0, 8).map((d) => (
                  <li key={d.departureId}>
                    <Link
                      to={`/staff/bookings?from=${d.startDate}&to=${d.startDate}`}
                      className="flex items-center justify-between gap-4 py-2.5 hover:text-sky-accent"
                    >
                      <span className="min-w-0">
                        <span className="tabular-nums text-dark-on-surface-variant">{day(d.startDate!)}</span> · {d.tourTitle}
                      </span>
                      <span className="shrink-0 tabular-nums">{t('staff.seats', { reserved: d.reservedSeats, total: d.totalSeats })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-body text-body-md text-dark-on-surface-variant">{t('staff.desk.noDepartures')}</p>
            )
          ) : (
            <div className="h-40 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
          )}
          {departures && departures.length > 8 ? (
            <Link to="/staff/departures?days=7" className="self-start font-label text-label-md text-sky-accent hover:underline">
              {t('staff.desk.allDepartures', { count: departures.length })}
            </Link>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

function Counter({ to, icon, label, value, note }: { to: string; icon: ReactNode; label: string; value?: number; note?: string }) {
  return (
    <li>
      <Link
        to={to}
        className="flex h-full flex-col gap-3 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-5 transition-colors duration-state-change hover:border-sky-accent/60 hover:bg-dark-surface-container [&_svg]:size-6 [&_svg]:text-sky-accent"
      >
        {icon}
        <span className="font-label text-label-lg text-dark-on-surface-variant">{label}</span>
        {value === undefined ? (
          <span className="h-10 w-16 animate-pulse rounded bg-dark-surface-container-high" aria-busy />
        ) : (
          <span className="font-headline text-headline-md tabular-nums" data-testid="counter">
            {value}
          </span>
        )}
        {note ? <span className="font-body text-body-sm tabular-nums text-dark-on-surface-variant">{note}</span> : null}
      </Link>
    </li>
  );
}
