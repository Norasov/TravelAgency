import { destinationScene } from '@/lib/destinationScene';
import { SavedPage } from './SavedPage';
import { useSaved } from '@/lib/saved';
import { useEffect, useMemo } from 'react';
import { BedDouble, CalendarDays, Map } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { tabOf, useMyBookings, type BookingTab, type MyBooking } from '@/api/bookings';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge } from '@/components/StatusBadge';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';

const TABS: BookingTab[] = ['active', 'past', 'cancelled'];

/** «Мои брони» Э-2.3 (ФФ-2.4): вкладки «Активные», «Прошедшие», «Отменённые»; туры и гостевые дома в одном списке. */
export function MyBookingsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.includes(params.get('tab') as BookingTab) ? params.get('tab') : 'active') as BookingTab;
  const bookings = useMyBookings();
  const saved = useSaved();

  useEffect(() => {
    document.title = `${t('layout.bookings')} — TravelAgency`;
  }, [t]);

  const groups = useMemo(() => {
    const today = toDateOnly(new Date());
    const by: Record<BookingTab, MyBooking[]> = { active: [], past: [], cancelled: [] };
    for (const b of bookings.data ?? []) by[tabOf(b, today)].push(b);
    by.active.sort((a, b) => a.start.localeCompare(b.start));
    by.past.sort((a, b) => b.start.localeCompare(a.start));
    by.cancelled.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return by;
  }, [bookings.data]);

  const list = groups[tab];
  return (
    <div className="flex flex-col gap-6">
      <div className="reservations-title">
        <h1>{t('layout.bookings')}</h1>
        <Link className="font-label text-sky-light underline underline-offset-4" to="/favorites">{t('lake.saved')}</Link>
      </div>
      <div role="tablist" aria-label={t('myBookings.tabs')} className="flex gap-2">
        {TABS.map((key) => (
          <button
            key={key}
            role="tab"
            id={`tab-${key}`}
            aria-selected={tab === key}
            aria-controls="bookings-panel"
            onClick={() => setParams(key === 'active' ? {} : { tab: key }, { replace: true })}
            className={cn(
              'flex min-h-[44px] items-center gap-2 rounded-field border px-4 font-label text-label-lg transition-colors duration-state-change',
              tab === key
                ? 'border-sky-accent bg-dark-surface-container-high text-dark-on-surface'
                : 'border-dark-outline-variant text-dark-on-surface-variant hover:bg-dark-surface-container-low',
            )}
          >
            {t(`myBookings.tab.${key}`)}
            {bookings.data ? (
              <span className="rounded-full bg-white/10 px-2 font-label text-label-sm tabular-nums">{groups[key].length}</span>
            ) : null}
          </button>
        ))}
      </div>
      <div id="bookings-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex flex-col gap-3">
        {bookings.isError ? (
          <ErrorState error={bookings.error} onRetry={() => void bookings.refetch()} />
        ) : !bookings.data ? (
          Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-pill bg-dark-surface-container-low" aria-hidden />
          ))
        ) : list.length === 0 ? (
          <div className="flex flex-col items-start gap-4 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-8">
            <p className="font-body text-body-lg">{t(`myBookings.empty.${tab}`)}</p>
            <ButtonLink to="/tours">{t('myBookings.toCatalog')}</ButtonLink>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {list.map((b) => (
              <li key={`${b.kind}-${b.id}`}>
                <BookingCard booking={b} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {(saved.tours.length > 0 || saved.stays.length > 0) && <SavedPage preview />}
    </div>
  );
}

export function BookingCard({ booking: b }: { booking: MyBooking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const debt = Math.max(0, b.total - b.paid);
  const Icon = b.kind === 'tour' ? Map : BedDouble;
  const scene = destinationScene(b.kind === 'tour' ? b.subtitle || b.title : b.title);
  const body = (
    <>
      <div className="flex min-w-[18rem] flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={b.status} />
          <span className="font-label text-label-md text-dark-on-surface-variant">{b.number}</span>
          <span className="flex items-center gap-1.5 font-label text-label-sm text-dark-on-surface-variant">
            <Icon className="size-4" aria-hidden />
            {t(`myBookings.kind.${b.kind}`)}
          </span>
        </div>
        <p className="break-words font-title text-title-lg">{b.title}</p>
        <p className="flex flex-wrap items-center gap-x-3 font-body text-body-md text-dark-on-surface-variant">
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <CalendarDays className="size-4" aria-hidden />
            {formatDay(parseDateOnly(b.start), language)} — {formatDay(parseDateOnly(b.end), language)}
          </span>
          {b.subtitle ? <span>{b.subtitle}</span> : null}
        </p>
      </div>
      <dl className="grid shrink-0 grid-cols-3 gap-x-4 xl:gap-x-6 gap-y-1 text-right font-body text-body-md">
        <dt className="font-label text-label-sm text-dark-on-surface-variant">{t('myBookings.total')}</dt>
        <dt className="font-label text-label-sm text-dark-on-surface-variant">{t('myBookings.paid')}</dt>
        <dt className="font-label text-label-sm text-dark-on-surface-variant">{t('myBookings.left')}</dt>
        <dd className="tabular-nums">{money.short(b.total)}</dd>
        <dd className="tabular-nums">{money.short(b.paid)}</dd>
        <dd className={cn('tabular-nums', debt > 0 && b.status !== 'Cancelled' && b.status !== 'Expired' && 'text-sky-accent')}>
          {money.short(debt)}
        </dd>
      </dl>
    </>
  );
  const cls =
    'booking-row flex flex-wrap items-center gap-x-6 gap-y-4 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-5';
  return (
    <Link
      to={b.kind === 'tour' ? `/account/bookings/${b.id}` : `/account/bookings/stay/${b.id}`}
      className={cn(cls, 'transition-colors duration-state-change hover:bg-dark-surface-container')}
    >
      {scene && <img className="booking-cover" src={scene} alt="" loading="lazy" />}
      {body}
    </Link>
  );
}
