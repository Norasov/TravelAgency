import { useStaffBookings } from '@/api/staff';
import { StatusBadge } from '@/components/StatusBadge';
import { useEffect, useState } from 'react';
import { AlertTriangle, BusFront, CalendarPlus, ClipboardCheck, Hourglass, Plus, Wallet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { isStale, useRates } from '@/api/admin';
import { useMe } from '@/api/auth';
import { useStaffDashboard } from '@/api/dashboard';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { ButtonLink } from '@/components/ui/Button';
import { formatDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { Counter, PageHead, Panel } from './ui';

/** Рабочий стол Э-3.1: сервер считает показатели по всей базе и отдаёт короткие списки. */
export function DeskPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const dashboard = useStaffDashboard();
  const recent = useStaffBookings({ sortBy: 'createdAt', sortDesc: true, pageSize: 5 });

  useEffect(() => {
    document.title = `${t('layout.desk')} — TravelAgency`;
  }, [t]);

  if (dashboard.isError) return <ErrorState error={dashboard.error} onRetry={() => void dashboard.refetch()} />;

  const data = dashboard.data;
  const expiring = data?.expiringBookings;
  const departures = data?.departures;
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
      <div className="desk-notices">
      <StaleRates />
      <Link to="/staff/tour-requests?status=New" className="flex items-center gap-3 rounded-field border border-dark-outline-variant bg-dark-surface-container-low p-4 font-label text-label-lg hover:text-sky-accent">
        <ClipboardCheck className="size-5" aria-hidden />{t('staff.desk.newTourRequests')}: {data?.newTourRequests ?? '…'}
      </Link>
      </div>
      <ul className="metrics grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Counter to="/staff/bookings?status=New" icon={<CalendarPlus />} label={t('staff.desk.newToday')} value={data?.newBookingsToday} links={[
          { to: '/staff/bookings?status=New', label: t('staff.desk.tourBookings') },
          { to: '/staff/stay-bookings?status=New', label: t('staff.desk.stayBookings') },
        ]} />
        <Counter
          to="/staff/bookings?status=New&sort=createdAt"
          icon={<Hourglass />}
          label={t('staff.desk.expiring')}
          value={data?.expiringToday}
          links={[
            { to: '/staff/bookings?status=New', label: t('staff.desk.tourBookings') },
            { to: '/staff/stay-bookings?status=New', label: t('staff.desk.stayBookings') },
          ]}
        />
        <Counter to="/staff/departures?days=7" icon={<BusFront />} label={t('staff.desk.departures')} value={data?.departuresThisWeek} />
        <Counter to="/staff/debtors" icon={<Wallet />} label={t('staff.desk.debtors')} value={data?.debtors} note={data ? money.short(data.totalDebt ?? 0) : undefined} />
      </ul>

      {recent.data?.data?.length ? (
        <Panel title={t('layout.staffBookings')} className="desk-recent">
          <table className="w-full text-left">
            <thead>
              <tr>
                <th>{t('staff.col.number')}</th>
                <th>{t('staff.col.client')}</th>
                <th>{t('staff.col.tour')}</th>
                <th>{t('staff.col.total')}</th>
                <th>{t('staff.status')}</th>
              </tr>
            </thead>
            <tbody>
              {recent.data.data.map(b => (
                <tr key={b.id}>
                  <td><Link to={'/staff/bookings/' + b.id} className="text-sky-accent hover:underline">{b.number}</Link></td>
                  <td>{b.clientName}</td>
                  <td>{b.tourTitle}</td>
                  <td>{money.short(b.totalAmount ?? 0)}</td>
                  <td>{b.status && <StatusBadge status={b.status} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : null}
      <div className="desk-feed">
        <Panel title={t('staff.desk.expiringList')}>
          {expiring ? (
            expiring.length ? (
              <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
                {expiring.map((b) => (
                  <li key={`${b.kind}-${b.id}`}>
                    <Link to={b.kind === 'Tour' ? `/staff/bookings/${b.id}` : `/staff/stay-bookings/${b.id}`} className="desk-entry hover:text-sky-accent">
                      <span className="min-w-0">
                        <span className="font-label text-label-lg">{b.number}</span> · {b.clientName}
                      </span>
                      <span>{b.objectTitle}</span>
                      <span className="tabular-nums">{money.short(b.totalAmount ?? 0)}</span>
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
                {departures.map((d) => (
                  <li key={d.id}>
                    <Link
                      to={`/staff/bookings?from=${d.startDate}&to=${d.startDate}`}
                      className="desk-entry hover:text-sky-accent"
                    >
                      <span>{day(d.startDate!)}</span>
                      <span>{d.tourTitle}</span>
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
          {data && data.departuresThisWeek! > 8 ? (
            <Link to="/staff/departures?days=7" className="self-start font-label text-label-md text-sky-accent hover:underline">
              {t('staff.desk.allDepartures', { count: data.departuresThisWeek })}
            </Link>
          ) : null}
        </Panel>
      </div>
    </div>
  );
}

/** Курс старше 48 часов виден и на рабочем столе (ФФ-5.4): менеджер предупреждён, администратор сразу идёт его обновить. */
function StaleRates() {
  const { t } = useTranslation();
  const me = useMe();
  const rates = useRates();
  const [now] = useState(() => Date.now());
  const stale = rates.data?.filter((c) => isStale(c, now)) ?? [];
  if (!stale.length) return null;
  return (
    <p role="alert" className="flex flex-wrap items-center gap-3 rounded-field border border-dashed border-ice-blue/70 bg-white/5 p-4 font-body text-body-md" data-testid="stale-rates">
      <AlertTriangle className="size-5 shrink-0 text-ice-blue" aria-hidden />
      {t('staff.desk.staleRates', { codes: stale.map((c) => c.code).join(', ') })}
      {me.data?.roles.includes('Admin') ? (
        <Link to="/admin/currencies" className="font-label text-label-md text-sky-accent hover:underline">
          {t('staff.desk.updateRates')}
        </Link>
      ) : null}
    </p>
  );
}
