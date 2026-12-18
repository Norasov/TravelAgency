import { ExternalLink, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ApiError } from '@/api/client';
import { addStayPayment, refreshStaff } from '@/api/staff';
import { cancelStayBooking, useStayBooking } from '@/api/stays';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { toast } from '@/components/Toast';
import { CancelDialog } from '@/features/account/CancelDialog';
import { Countdown } from '@/features/booking/Countdown';
import { formatDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { History, Line, useDateTime } from './BookingDetails';
import { PaymentForm } from './PaymentForm';
import { Panel } from './ui';

const ACTIVE: BookingStatus[] = ['New', 'Confirmed', 'Paid'];

/** Карточка брони гостевого дома (Э-3.8): оплата, телефон хозяина, история, отмена по правилам домов. */
export function StayBookingDetails({ id }: { id: string }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const dateTime = useDateTime();
  const booking = useStayBooking(id);

  if (booking.isError) {
    return booking.error instanceof ApiError && (booking.error.status === 404 || booking.error.status === 400) ? (
      <Panel title={t('myBookings.notFound')}>
        <p className="font-body text-body-md text-dark-on-surface-variant">{t('staff.pickOther')}</p>
      </Panel>
    ) : (
      <ErrorState error={booking.error} onRetry={() => void booking.refetch()} />
    );
  }
  if (!booking.data) return <div className="h-[32rem] animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  const b = booking.data;
  const status = b.status as BookingStatus;
  const debt = b.debtAmount ?? 0;
  const day = (v: string) => formatDay(parseDateOnly(v), language);

  return (
    <div className="flex flex-col gap-4" aria-label={b.number ?? undefined}>
      <header className="flex flex-col gap-2 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <span className="font-label text-label-lg text-dark-on-surface-variant" data-testid="details-number">
            {b.number}
          </span>
        </div>
        <h2 className="font-headline text-headline-sm uppercase">{b.guesthouseName}</h2>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          {b.roomName} · {day(b.checkIn!)} — {day(b.checkOut!)} · {t('stayCatalog.forNights', { count: b.nights ?? 0 })}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-label text-label-md">
          {b.phone ? (
            <a href={`tel:${b.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-1.5 hover:text-sky-accent">
              <Phone className="size-4" aria-hidden />
              {t('staff.hostPhone', { phone: b.phone })}
            </a>
          ) : null}
          <Link to={`/stays/${b.guesthouseId}`} target="_blank" className="flex items-center gap-1.5 hover:text-sky-accent">
            <ExternalLink className="size-4" aria-hidden />
            {t('staff.openStay')}
          </Link>
        </div>
      </header>

      <Panel title={t('myBookings.money')}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 font-body text-body-md">
          <Line label={t('calc.total')} value={money.short(b.totalAmount ?? 0)} strong />
          <Line label={t('myBookings.paid')} value={money.short(b.paidAmount ?? 0)} />
          {status === 'Cancelled' || status === 'Expired' ? null : <Line label={t('myBookings.left')} value={money.short(debt)} />}
          <Line label={t('staff.prepayment')} value={money.short(b.prepaymentAmount ?? 0)} />
          <Line label={t('stayBooking.rooms')} value={String(b.roomsCount)} />
          <Line label={t('stayCatalog.guests')} value={String(b.guestsCount)} />
          <Line label={t('stayBooking.pricePerNight')} value={money.short(b.pricePerNight ?? 0)} />
          {b.penaltyAmount ? <Line label={t('myBookings.penalty')} value={money.short(b.penaltyAmount)} /> : null}
          {b.comment ? <Line label={t('booking.comment')} value={b.comment} /> : null}
        </dl>
        {status === 'New' ? (
          <p className="flex flex-wrap items-center gap-x-3 rounded-field bg-dark-surface-container p-3 font-body text-body-md">
            {t('myBookings.prepayBy', { amount: money.short(b.prepaymentAmount ?? 0), date: dateTime(b.expiresAt!) })}
            <Countdown to={new Date(b.expiresAt!)} className="font-label text-label-lg tabular-nums text-sky-accent" />
          </p>
        ) : null}
      </Panel>

      {(status === 'New' || status === 'Confirmed') && debt > 0 ? (
        <PaymentForm debt={debt} prepayment={b.prepaymentAmount ?? 0} isNew={status === 'New'} queryKey={['stay-booking', b.id]} pay={(body) => addStayPayment(b.id!, body)} />
      ) : null}

      {b.payments?.length ? (
        <Panel title={t('myBookings.payments')}>
          <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
            {b.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2">
                <span>
                  {dateTime(p.paidAt!)} · {t(`myBookings.method.${p.method}`)}
                  {p.userName ? <span className="text-dark-on-surface-variant"> · {p.userName}</span> : null}
                </span>
                <span className="tabular-nums">
                  {p.type === 'Refund' ? '−' : ''}
                  {money.short(p.amount ?? 0)}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      <History history={b.history ?? []} />

      {ACTIVE.includes(status) ? (
        <div className="self-start">
          <CancelDialog
            number={b.number!}
            start={b.checkIn!}
            total={b.totalAmount ?? 0}
            paid={b.paidAmount ?? 0}
            isNew={status === 'New'}
            kind="Guesthouse"
            cancel={(reason) => cancelStayBooking(b.id!, reason)}
            queryKey={['stay-booking', b.id]}
            onDone={(r) => {
              toast(t('staff.cancelled', { number: r.number }));
              void refreshStaff();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
