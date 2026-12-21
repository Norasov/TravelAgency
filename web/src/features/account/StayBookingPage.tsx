import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarPlus, Check, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import type { CancelResult } from '@/api/bookings';
import { cancelStayBooking, useStayBooking, type StayBooking } from '@/api/stays';
import { ErrorState } from '@/components/ErrorState';
import { AgencyContactLinks } from '@/components/AgencyContactLinks';
import { MapLink } from '@/components/MapLink';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Countdown } from '@/features/booking/Countdown';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { downloadIcs } from '@/lib/ics';
import { usePrefs } from '@/lib/prefs';
import { CancelDialog } from './CancelDialog';

const card = 'flex flex-col gap-4 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6';
const ACTIVE: BookingStatus[] = ['New', 'Confirmed', 'Paid'];

/** Бронь гостевого дома в «Моих бронях» (ФФ-2.4–2.6): даты, комнаты, оплата, телефон хозяина после оплаты, отмена. */
export function StayBookingPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const booking = useStayBooking(id);

  useEffect(() => {
    if (booking.data?.number) document.title = `${booking.data.number} — TravelAgency`;
  }, [booking.data?.number]);

  if (booking.isError) {
    const missing = booking.error instanceof ApiError && (booking.error.status === 404 || booking.error.status === 400);
    return missing ? (
      <div className={cn(card, 'items-start')}>
        <h1 className="font-headline text-headline-md uppercase">{t('myBookings.notFound')}</h1>
        <ButtonLink to="/account/bookings">{t('layout.bookings')}</ButtonLink>
      </div>
    ) : (
      <ErrorState error={booking.error} onRetry={() => void booking.refetch()} />
    );
  }
  if (!booking.data) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  return <View booking={booking.data} />;
}

function View({ booking: b }: { booking: StayBooking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const status = b.status as BookingStatus;
  const [cancelled, setCancelled] = useState<CancelResult | null>(null);
  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const dateTime = (v: string) =>
    `${formatDay(new Date(v), language)} ${new Date(v).toLocaleTimeString(language === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}`;

  return (
    <div className="flex flex-col gap-6">
      <Link to="/account/bookings" className="flex min-h-[44px] items-center gap-2 self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent">
        <ArrowLeft className="size-4" aria-hidden />
        {t('layout.bookings')}
      </Link>
      <header className="order-heading flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <span className="font-label text-label-lg text-dark-on-surface-variant">{b.number}</span>
        </div>
        <h1 className="break-words font-headline text-headline-md uppercase">
          <Link to={`/stays/${b.guesthouseId}`} className="hover:text-sky-accent">
            {b.guesthouseName}
          </Link>
        </h1>
        <p className="font-body text-body-lg text-dark-on-surface-variant">
          {[b.address, `${day(b.checkIn!)} — ${day(b.checkOut!)}`].filter(Boolean).join(' · ')}
        </p>
      </header>

      <AgencyContactLinks />
      <MapLink latitude={b.latitude} longitude={b.longitude} />

      {cancelled ? (
        <div role="status" className="flex items-start gap-3 rounded-field border border-sky-accent/60 bg-sky-accent/10 p-4 font-body text-body-md">
          <Check className="mt-0.5 size-5 shrink-0 text-sky-accent" aria-hidden />
          <p>{t('myBookings.cancelDone', { penalty: money.short(cancelled.penaltyAmount ?? 0), refund: money.short(cancelled.refundAmount ?? 0) })}</p>
        </div>
      ) : null}

      <div className="grid grid-cols-12 items-start gap-6">
        <div className="col-span-7 flex min-w-0 flex-col gap-6 xl:col-span-8">
          <section className={card} aria-labelledby="s-params">
            <h2 id="s-params" className="font-title text-title-lg">
              {t('myBookings.params')}
            </h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 font-body text-body-md">
              <Item label={t('booking.room')} value={b.roomName ?? ''} />
              <Item label={t('stayBooking.nights')} value={t('stayCatalog.forNights', { count: b.nights ?? 0 })} />
              <Item label={t('stayBooking.rooms')} value={String(b.roomsCount)} />
              <Item label={t('stayCatalog.guests')} value={String(b.guestsCount)} />
              <Item label={t('stayBooking.pricePerNight')} value={money.short(b.pricePerNight ?? 0)} />
              {b.comment ? <Item label={t('booking.comment')} value={b.comment} /> : null}
            </dl>
          </section>

          <section className={card} aria-labelledby="s-host">
            <h2 id="s-host" className="font-title text-title-lg">
              {t('stayBooking.host')}
            </h2>
            {b.phone ? (
              <a href={`tel:${b.phone.replace(/[^\d+]/g, '')}`} className="flex min-h-[44px] items-center gap-3 self-start font-title text-title-md hover:text-sky-accent">
                <Phone className="size-5 text-sky-accent" aria-hidden />
                {b.phone}
              </a>
            ) : (
              <p className="flex items-start gap-3 font-body text-body-md text-dark-on-surface-variant">
                <Phone className="mt-0.5 size-5 shrink-0" aria-hidden />
                {t('stayPage.phoneAfterPay')}
              </p>
            )}
          </section>

          {b.payments?.length ? (
            <section className={card} aria-labelledby="s-payments">
              <h2 id="s-payments" className="font-title text-title-lg">
                {t('myBookings.payments')}
              </h2>
              <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
                {b.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2">
                    <span>
                      {dateTime(p.paidAt!)} · {t(`myBookings.method.${p.method}`)}
                    </span>
                    <span className="tabular-nums">
                      {p.type === 'Refund' ? '−' : ''}
                      {money.short(p.amount ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {b.history?.length ? (
            <section className={card} aria-labelledby="s-history">
              <h2 id="s-history" className="font-title text-title-lg">
                {t('myBookings.history')}
              </h2>
              <ol className="flex flex-col gap-3">
                {b.history.map((h, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-3 font-body text-body-md">
                    <span className="w-44 shrink-0 tabular-nums text-dark-on-surface-variant">{dateTime(h.changedAt!)}</span>
                    <StatusBadge status={h.toStatus as BookingStatus} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="col-span-5 flex min-w-0 flex-col gap-4 xl:col-span-4" aria-label={t('myBookings.money')}>
          <div className="flex flex-col gap-3 rounded-pill bg-white p-6 text-light-on-surface" data-surface="light">
            <dl className="flex flex-col gap-2 font-body text-body-md">
              <div className="flex flex-col">
                <dt className="font-title text-title-md">{t('calc.total')}</dt>
                <dd className="font-headline text-headline-sm tabular-nums text-lake" data-testid="b-total">
                  {money.short(b.totalAmount ?? 0)}
                </dd>
              </div>
              <Line label={t('myBookings.paid')} value={money.short(b.paidAmount ?? 0)} />
              {status === 'Cancelled' || status === 'Expired' ? null : <Line label={t('myBookings.left')} value={money.short(b.debtAmount ?? 0)} />}
              {b.penaltyAmount ? <Line label={t('myBookings.penalty')} value={money.short(b.penaltyAmount)} /> : null}
            </dl>
            {status === 'New' ? (
              <div className="rounded-field bg-light-surface-container-low p-4">
                <p className="font-label text-label-md">{t('myBookings.prepayBy', { amount: money.short(b.prepaymentAmount ?? 0), date: dateTime(b.expiresAt!) })}</p>
                <Countdown to={new Date(b.expiresAt!)} className="mt-1 block font-title text-title-lg tabular-nums text-lake" />
                <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">{t('stayBooking.hold24')}</p>
              </div>
            ) : null}
          </div>
          {ACTIVE.includes(status) ? (
            <Button
              variant="secondary"
              icon={<CalendarPlus strokeWidth={2} />}
              onClick={() =>
                downloadIcs({ id: b.id!, number: b.number!, title: b.guesthouseName ?? '', place: b.address ?? '', start: b.checkIn!, end: b.checkOut! })
              }
            >
              {t('myBookings.calendar')}
            </Button>
          ) : null}
          {ACTIVE.includes(status) && !cancelled ? (
            <CancelDialog
              id={b.id!}
              stay
              number={b.number!}
              isNew={status === 'New'}
              cancel={(reason) => cancelStayBooking(b.id!, reason)}
              queryKey={['stay-booking', b.id]}
              onDone={setCancelled}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-label text-label-sm text-dark-on-surface-variant">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-light-on-surface-variant">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
