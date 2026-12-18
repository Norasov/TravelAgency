import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, ExternalLink, Pencil, Phone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { cancelBooking, useBooking, type Booking } from '@/api/bookings';
import { ApiError } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { addPayment, refreshStaff, updateBooking, useClient } from '@/api/staff';
import { useMealPlans, usePriceCalculation, useRoomTypes, useTour } from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Stepper } from '@/components/ui/Stepper';
import { CancelDialog } from '@/features/account/CancelDialog';
import { TouristsSection } from '@/features/account/BookingPage';
import { Countdown } from '@/features/booking/Countdown';
import { personsText } from '@/features/booking/tourists';
import { formatDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { Panel, SaveError, TextArea, useReportDirty } from './ui';
import { PaymentForm } from './PaymentForm';

const ACTIVE: BookingStatus[] = ['New', 'Confirmed', 'Paid'];

export function useDateTime() {
  const language = usePrefs((s) => s.language);
  return (v: string) =>
    `${formatDay(new Date(v), language)} ${new Date(v).toLocaleTimeString(language === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
}

/** Карточка брони тура Э-3.7 (ФФ-3.5): деньги и оплата, состав в статусе «Ждёт предоплату», туристы, история с автором, отмена. */
export function BookingDetails({ id }: { id: string }) {
  const { t } = useTranslation();
  const booking = useBooking(id);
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
  return <View b={booking.data} />;
}

function View({ b }: { b: Booking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const dateTime = useDateTime();
  const tour = useTour(b.tourId!);
  const client = useClient(b.clientId!);
  const [editingTourists, setEditingTourists] = useState(false);
  useReportDirty('tourists', editingTourists);
  const status = b.status as BookingStatus;
  const debt = b.debtAmount ?? 0;
  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const phone = client.data?.phone;

  return (
    <div className="flex flex-col gap-4" aria-label={b.number}>
      <header className="flex flex-col gap-2 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <span className="font-label text-label-lg text-dark-on-surface-variant" data-testid="details-number">
            {b.number}
          </span>
        </div>
        <h2 className="font-headline text-headline-sm uppercase">{b.tourTitle}</h2>
        <p className="font-body text-body-md text-dark-on-surface-variant">
          {b.destinationName} · {day(b.startDate!)} — {day(b.endDate!)} · {personsText(t, { adults: b.adultsCount, children: b.childrenCount, infants: b.infantsCount })}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-label text-label-md">
          <Link to={`/staff/clients/${b.clientId}`} className="text-sky-accent hover:underline">
            {b.clientName}
          </Link>
          {phone ? (
            <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-1.5 hover:text-sky-accent">
              <Phone className="size-4" aria-hidden />
              {phone}
            </a>
          ) : null}
          <Link to={`/tours/${b.tourId}`} target="_blank" className="flex items-center gap-1.5 hover:text-sky-accent">
            <ExternalLink className="size-4" aria-hidden />
            {t('staff.openTour')}
          </Link>
        </div>
      </header>

      {b.warnings?.length ? (
        <ul role="alert" className="flex flex-col gap-1 rounded-field border border-dashed border-ice-blue/60 p-4 font-body text-body-md">
          {b.warnings.map((w) => (
            <li key={w} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ice-blue" aria-hidden />
              {w}
            </li>
          ))}
        </ul>
      ) : null}

      <Panel title={t('myBookings.money')}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 font-body text-body-md">
          <Line label={t('calc.total')} value={money.short(b.totalAmount ?? 0)} strong />
          <Line label={t('myBookings.paid')} value={money.short(b.paidAmount ?? 0)} />
          {status === 'Cancelled' || status === 'Expired' ? null : <Line label={t('myBookings.left')} value={money.short(debt)} />}
          <Line label={t('staff.prepayment')} value={money.short(b.prepaymentAmount ?? 0)} />
          {b.discountAmount ? <Line label={t('staff.discount', { percent: b.discountPercent })} value={`−${money.short(b.discountAmount)}`} /> : null}
          {b.penaltyAmount ? <Line label={t('myBookings.penalty')} value={money.short(b.penaltyAmount)} /> : null}
          {b.roomTypeName ? <Line label={t('booking.room')} value={b.roomTypeName} /> : null}
          <Line label={t('booking.meal')} value={b.mealPlanName ?? t('booking.noMeal')} />
          {b.services?.length ? <Line label={t('booking.services')} value={b.services.map((s) => s.name).join(', ')} /> : null}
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
        <PaymentForm debt={debt} prepayment={b.prepaymentAmount ?? 0} isNew={status === 'New'} queryKey={['booking', b.id]} pay={(body) => addPayment(b.id!, body)} />
      ) : null}

      {status === 'New' ? <Composition b={b} /> : null}

      <TouristsSection booking={b} staff onEditing={setEditingTourists} />

      {b.payments?.length ? (
        <Panel title={t('myBookings.payments')}>
          <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
            {b.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2">
                <span>
                  {dateTime(p.paidAt!)} · {t(`myBookings.method.${p.method}`)}
                  {p.userName ? <span className="text-dark-on-surface-variant"> · {p.userName}</span> : null}
                  {p.comment ? <span className="block text-body-sm text-dark-on-surface-variant">{p.comment}</span> : null}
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
            start={b.startDate!}
            total={b.totalAmount ?? 0}
            paid={b.paidAmount ?? 0}
            isNew={status === 'New'}
            kind={tour.data ? (tour.data.isDomestic ? 'Domestic' : 'Foreign') : undefined}
            cancel={(reason) => cancelBooking(b.id!, reason)}
            queryKey={['booking', b.id]}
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

export function History({ history }: { history: NonNullable<Booking['history']> }) {
  const { t } = useTranslation();
  const dateTime = useDateTime();
  if (!history.length) return null;
  return (
    <Panel title={t('myBookings.history')}>
      <ol className="flex flex-col gap-3">
        {history.map((h, i) => (
          <li key={i} className="flex flex-col gap-1 font-body text-body-md">
            <span className="flex flex-wrap items-center gap-3">
              <StatusBadge status={h.toStatus as BookingStatus} />
              <span className="tabular-nums text-dark-on-surface-variant">{dateTime(h.changedAt!)}</span>
              <span className="text-dark-on-surface-variant">{h.userName ?? t('staff.system')}</span>
            </span>
            {h.comment ? <span className="text-body-sm text-dark-on-surface-variant">{h.comment}</span> : null}
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="font-label text-label-sm text-dark-on-surface-variant">{label}</dt>
      <dd className={strong ? 'font-title text-title-lg tabular-nums' : 'break-words tabular-nums'}>{value}</dd>
    </div>
  );
}

/**
 * Состав и скидка в статусе «Ждёт предоплату» (ФФ-3.5): новый итог считается сервером до сохранения.
 * В брони нет id номера и питания — берём их из справочников по названию; не нашли — правка закрыта, чтобы не сбросить номер.
 */
function Composition({ b }: { b: Booking }) {
  const { t } = useTranslation();
  const money = useMoney();
  const rooms = useRoomTypes();
  const meals = useMealPlans();
  const [open, setOpen] = useState(false);
  const [adults, setAdults] = useState(b.adultsCount ?? 1);
  const [children, setChildren] = useState(b.childrenCount ?? 0);
  const [infants, setInfants] = useState(b.infantsCount ?? 0);
  const [discount, setDiscount] = useState(String(b.discountPercent ?? 0));
  const [comment, setComment] = useState(b.comment ?? '');
  const roomTypeId = b.roomTypeName ? rooms.data?.find((r) => r.name === b.roomTypeName)?.id : undefined;
  const mealPlanId = b.mealPlanName ? meals.data?.find((m) => m.name === b.mealPlanName || `${m.code} · ${m.name}` === b.mealPlanName || m.code === b.mealPlanName)?.id : undefined;
  const ready = rooms.data && meals.data;
  const resolved = (!b.roomTypeName || roomTypeId) && (!b.mealPlanName || mealPlanId);
  const percent = Number(discount.replace(',', '.'));
  const discountError = !(percent >= 0 && percent <= 10) ? t('staff.discountRange') : percent > 0 && !comment.trim() ? t('staff.discountComment') : undefined;
  const changed = adults !== b.adultsCount || children !== b.childrenCount || infants !== b.infantsCount || percent !== (b.discountPercent ?? 0) || comment !== (b.comment ?? '');
  useReportDirty('composition', open && changed);
  const body = { roomTypeId, mealPlanId, adults, children, infants, extraServiceIds: (b.services ?? []).map((s) => s.extraServiceId!), manualDiscountPercent: percent || 0 };
  const price = usePriceCalculation(open && resolved && !discountError ? { departureId: b.departureId!, ...body } : null);
  const save = useMutation({
    mutationFn: () => updateBooking(b.id!, { ...body, comment: comment.trim() || null }),
    onSuccess: async (r) => {
      toast(r.message);
      setOpen(false);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['booking', b.id] }), refreshStaff()]);
    },
  });

  return (
    <Panel
      title={t('staff.composition')}
      actions={
        open ? null : (
          <Button variant="secondary" icon={<Pencil strokeWidth={2} />} disabled={!ready || !resolved} onClick={() => setOpen(true)}>
            {t('staff.change')}
          </Button>
        )
      }
    >
      {ready && !resolved ? <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.compositionLocked')}</p> : null}
      {open ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!discountError) save.mutate();
          }}
        >
          <div className="flex flex-col divide-y divide-white/15">
            <Stepper title={t('calc.adults')} value={adults} min={1} max={50} onChange={setAdults} />
            <Stepper title={t('calc.children')} value={children} min={0} max={50} onChange={setChildren} />
            <Stepper title={t('calc.infants')} value={infants} min={0} max={20} onChange={setInfants} />
          </div>
          <Field label={t('staff.manualDiscount')} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} error={discountError} />
          <TextArea id="composition-comment" label={t('booking.comment')} value={comment} onChange={setComment} />
          <p className="font-body text-body-md" aria-live="polite">
            {price.data ? t('staff.newTotal', { total: money.short(price.data.total ?? 0), old: money.short(b.totalAmount ?? 0) }) : price.isError ? price.error.message : '…'}
          </p>
          <p className="font-body text-body-sm text-dark-on-surface-variant">{t('staff.touristsAfter')}</p>
          <SaveError error={save.error} />
          <div className="flex gap-3">
            <Button type="submit" disabled={save.isPending || Boolean(discountError) || !changed}>
              {t('staff.save')}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('myBookings.cancelEdit')}
            </Button>
          </div>
        </form>
      ) : null}
    </Panel>
  );
}
